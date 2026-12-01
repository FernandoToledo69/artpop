Artpop - evidencias do benchmark de recomendacoes
Ambiente: win32 x64; Node v24.14.0; CPUs logicas=12
Dados: 40000 produtos sinteticos; aquecimento=1 chamada por modo; repeticoes=5; limite=8

## Log da comunicação HTTP
HTTP GET /health -> 200
HTTP POST /recommendations -> 200 mode=sequential
HTTP POST /recommendations -> 200 mode=parallel
Workers paralelos registrados: 4
Módulos envolvidos: benchmark -> Recommendation Service

## Resultados por repetição

| Repeticao | Sequencial HTTP (ms) | Sequencial pontuacao (ms) | Paralelo HTTP (ms) | Paralelo pontuacao (ms) |
|---:|---:|---:|---:|---:|
| 1 | 712.56 | 332.98 | 606.82 | 242.04 |
| 2 | 1047.65 | 521.07 | 718.82 | 272.90 |
| 3 | 736.07 | 380.63 | 1081.61 | 422.86 |
| 4 | 889.28 | 454.49 | 842.58 | 328.09 |
| 5 | 798.00 | 392.16 | 404.69 | 162.65 |

| Modo | Workers | Latencia HTTP mediana (ms) | Calculo do score mediano (ms) |
|---|---:|---:|---:|
| Sequencial | 1 | 798.00 | 392.16 |
| Paralelo | 4 | 718.82 | 272.90 |
Speedup HTTP: 1.11x
Speedup pontuacao: 1.44x
Resultados equivalentes: sim (8 recomendacoes)
