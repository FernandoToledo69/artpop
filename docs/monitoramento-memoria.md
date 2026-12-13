# Monitoramento e limites de memória

Este recurso complementa o painel do administrador com três níveis de leitura:

1. **Sistema operacional:** memória e CPU visíveis ao processo Node.js.
2. **Container:** memória atual, limite configurado e contadores de `memory.events` do cgroup v2.
3. **Processo:** RSS, heap do JavaScript, memória externa e buffers do Node.js.

## Limites definidos no Docker Compose

O [docker-compose.yml](../docker-compose.yml) estabelece limites máximos e reservas iniciais:

| Serviço | Limite | Reserva | Proteção adicional |
| --- | ---: | ---: | --- |
| PostgreSQL | 512 MiB | 128 MiB | Limite do container |
| Redis | 128 MiB | 32 MiB | Limite do container |
| API | 512 MiB | 192 MiB | Heap Node.js limitado a 320 MiB |
| Worker de filas | 384 MiB | 128 MiB | Heap Node.js limitado a 256 MiB |
| Recomendações | 1280 MiB | 256 MiB | Heap principal limitado a 256 MiB e até 128 MiB de heap antigo por worker thread |

As reservas não são memória pré-alocada; são valores que o Docker usa para planejar a memória. O limite impede que um container consuma memória ilimitada, mas, se o serviço ultrapassar sua cota, o kernel ainda pode encerrá-lo. Por isso, os valores são pontos de partida para desenvolvimento e precisam ser revistos com medições na máquina de deploy.

`--max-old-space-size` limita a parte antiga do heap JavaScript, não toda a memória do processo. O RSS também inclui memória nativa, buffers e outras regiões. O limite do container continua sendo a proteção final. As workers de recomendação têm limites próprios porque cada thread executa seu próprio heap V8.

## Eventos e alertas

Nos containers Linux com cgroup v2, o backend lê:

- `memory.current`: bytes de memória usados pelo container.
- `memory.max`: limite de memória do cgroup; o valor `max` significa que não há limite definido.
- `memory.events`: contadores cumulativos `high`, `max`, `oom` e `oom_kill`.

O contador `oom_kill` informa que o kernel já encerrou um processo por pressão de memória naquele cgroup. Os três processos Node.js (API, worker e recomendações) fazem uma leitura a cada 10 segundos e registram logs JSON quando:

- o uso alcança 85% do limite;
- a pressão volta para menos de 85%;
- o contador `oom_kill` aumenta ou já está acima de zero quando o processo inicia.

O painel atualiza as métricas do backend a cada cinco segundos. A leitura automática do monitoramento é útil para diagnóstico, mas não garante que um evento ocorrido entre amostras será registrado antes de um encerramento abrupto. Os contadores cgroup e o estado do Docker são fontes complementares.

O acesso é somente de leitura aos arquivos do cgroup v2. O socket do Docker não é montado nos containers.

Em Windows, macOS ou Linux sem os arquivos de memória cgroup v2, o painel informa que a métrica de container não está disponível; as métricas do processo e do SO continuam sendo mostradas. As métricas cgroup exibidas são as do container da API; o worker e o serviço de recomendações escrevem seus próprios alertas nos logs.

## Conferência local

Suba a stack:

```powershell
docker compose up -d --build
```

Veja limites e consumo dos containers:

```powershell
docker stats --no-stream
docker compose exec backend sh -c "cat /sys/fs/cgroup/memory.current; cat /sys/fs/cgroup/memory.max; cat /sys/fs/cgroup/memory.events"
```

Veja os alertas escritos pela aplicação:

```powershell
docker compose logs --since=10m backend worker recommendation-service
```

Confira se algum container foi encerrado por OOM:

```powershell
docker compose ps --all -q | ForEach-Object {
  docker inspect --format "{{.Name}} OOMKilled={{.State.OOMKilled}} ExitCode={{.State.ExitCode}}" $_
}
```

No monitor do painel administrativo, procure por **Memória e eventos de OOM**. Compare o uso atual do container da API com o limite e o RSS/heap do processo. `docker stats` também permite comparar os limites e o consumo de todos os serviços na máquina.

As métricas do cartão **Memória** são as que o SO disponibiliza ao processo Node.js. Dependendo da plataforma, podem refletir a máquina ou a VM Linux do Docker, não um container específico. Para o container da API, use o cartão separado **Memória do container**; para os demais containers, consulte `docker stats`.

Se o uso ficar frequentemente próximo do limite, primeiro investigue filas acumuladas, payloads grandes ou o volume de recomendações. Só aumente o limite depois de medir a memória disponível no host e a necessidade real do serviço; aumentar todos os limites sem olhar a capacidade do host pode transferir o problema para o sistema operacional.
