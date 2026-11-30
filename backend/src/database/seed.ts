import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { ProductCategory } from '@prisma/client';
import { prisma } from '../config/database';

const demoProducts: Array<{
  id: string;
  title: string;
  category: ProductCategory;
  technique: string;
  description: string;
  price: number;
  stock: number;
  weightKg: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  mainImage: string;
  createdAt: string;
}> = [
  {
    id: 'stefani-1',
    title: 'Chromatic Pulse',
    category: 'OUTROS',
    technique: 'Colagem digital',
    description: 'Uma composição vibrante que mistura recortes, textura e referências visuais da cultura pop.',
    price: 198,
    stock: 5,
    weightKg: 0.3,
    lengthCm: 32,
    widthCm: 4,
    heightCm: 32,
    mainImage: 'https://images.unsplash.com/photo-1549490349-8643362247b5?auto=format&fit=crop&w=900&q=85',
    createdAt: '2026-02-01',
  },
  {
    id: 'demo-1',
    title: 'Vaso Maré Serena',
    category: 'CERAMICA',
    technique: 'Modelagem manual',
    description: 'Cerâmica de alta temperatura com acabamento natural.',
    price: 168,
    stock: 4,
    weightKg: 1.2,
    lengthCm: 20,
    widthCm: 20,
    heightCm: 30,
    mainImage: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcR4vastJAhGTtd-oop9R68NQCR5NZg3Q2En_wOtpmrTTg&s',
    createdAt: '2026-01-10',
  },
  {
    id: 'demo-2',
    title: 'Sol de Dentro',
    category: 'MADEIRA',
    technique: 'Xilogravura',
    description: 'Gravura autoral impressa manualmente em papel algodão.',
    price: 92,
    stock: 8,
    weightKg: 0.2,
    lengthCm: 32,
    widthCm: 4,
    heightCm: 42,
    mainImage: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRYHtew26nGqIHbOPfxir6vSz3ulCU_2IxwBEsGuxILsA&s',
    createdAt: '2026-01-12',
  },
  {
    id: 'demo-3',
    title: 'Manta Caminho das Águas',
    category: 'TEXTIL',
    technique: 'Tear manual',
    description: 'Manta tecida com fios de algodão e lã reciclada.',
    price: 340,
    stock: 2,
    weightKg: 1,
    lengthCm: 35,
    widthCm: 15,
    heightCm: 25,
    mainImage: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTReBMm8JrHMHLJWMFwwKa9ffxQJICQH5MvgSoce2ScAQ&s',
    createdAt: '2026-01-15',
  },
  {
    id: 'demo-4',
    title: 'Colar Encanto do Capibaribe',
    category: 'JOALHERIA',
    technique: 'Filigrana',
    description: 'Joia leve inspirada nas águas e pontes da cidade.',
    price: 245,
    stock: 3,
    weightKg: 0.15,
    lengthCm: 18,
    widthCm: 8,
    heightCm: 5,
    mainImage: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSS82Me8J_zrUee80e5cZBJsHBNa5dz0tY78vaSVqWwES_ik3zn7gw6t4U&s=10',
    createdAt: '2026-01-18',
  },
  {
    id: 'demo-5',
    title: 'Tábua Raízes',
    category: 'MADEIRA',
    technique: 'Entalhe manual',
    description: 'Madeira reaproveitada entalhada peça a peça.',
    price: 210,
    stock: 5,
    weightKg: 1.4,
    lengthCm: 38,
    widthCm: 28,
    heightCm: 5,
    mainImage: 'https://assets.sistemawbuy.com.br/arquivos/25da0811fb048bfc1888f770199b3664/produtos/69795c698a973/img_2590-69795dd2b06fd.jpg',
    createdAt: '2026-01-20',
  },
  {
    id: 'demo-6',
    title: 'Brisa em Fios',
    category: 'TEXTIL',
    technique: 'Macramê',
    description: 'Painel decorativo feito com cordão de algodão cru.',
    price: 128,
    stock: 6,
    weightKg: 0.8,
    lengthCm: 35,
    widthCm: 12,
    heightCm: 45,
    mainImage: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTXmeVML2NbQcCgXkbL5eW5vhLdmIWZHeKFo2ffZVfcFmlYGeTGh5Z6yP-C&s=10',
    createdAt: '2026-01-22',
  },
  {
    id: 'demo-7',
    title: 'Casario em Cores',
    category: 'OUTROS',
    technique: 'Aquarela',
    description: 'Aquarela original sobre papel de algodão.',
    price: 76,
    stock: 10,
    weightKg: 0.2,
    lengthCm: 32,
    widthCm: 4,
    heightCm: 42,
    mainImage: 'https://cdn.awsli.com.br/800x800/624/624507/produto/347128140/xilogravura_22-w5ta0rvrxy.jpg',
    createdAt: '2026-01-24',
  },
  {
    id: 'demo-8',
    title: 'Cumbuca Terra Viva',
    category: 'CERAMICA',
    technique: 'Raku',
    description: 'Peça única queimada em forno raku com esmaltação artesanal.',
    price: 186,
    stock: 1,
    weightKg: 0.7,
    lengthCm: 22,
    widthCm: 22,
    heightCm: 17,
    mainImage: 'https://letseatit.com.br/cdn/shop/files/WhatsAppImage2026-02-10at15.13.49.jpg?v=1770747692',
    createdAt: '2026-01-26',
  },
];

async function main() {
  const passwordHash = await bcrypt.hash('123456', 12);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@artpop.local' },
    update: {},
    create: {
      name: 'Admin artpop',
      email: 'admin@artpop.local',
      passwordHash,
      role: 'ADMIN',
    },
  });

  const artisanUser = await prisma.user.upsert({
    where: { email: 'ana.lima@email.com' },
    update: {
      name: 'Ana Lima',
      role: 'ARTISAN',
    },
    create: {
      name: 'Ana Lima',
      email: 'ana.lima@email.com',
      passwordHash,
      role: 'ARTISAN',
    },
  });

  const artisanProfile = {
    name: 'Ateliê Ana Lima',
    city: 'Campina Grande',
    state: 'PB',
    bio: 'Peças autorais feitas à mão.',
    status: 'ACTIVE' as const,
  };
  const artisan = await prisma.artisan.upsert({
    where: { userId: artisanUser.id },
    create: { userId: artisanUser.id, ...artisanProfile },
    update: artisanProfile,
  });

  const count = await prisma.product.count({ where: { artisanId: artisan.id } });
  if (count === 0) {
    await prisma.product.create({
      data: {
        title: 'Vaso cerâmico azul',
        category: 'CERAMICA',
        technique: 'Cerâmica artesanal',
        description: 'Peça decorativa pintada à mão.',
        price: 189.9,
        stock: 8,
        weightKg: 1.2,
        lengthCm: 20,
        widthCm: 20,
        heightCm: 30,
        mainImage: 'https://images.unsplash.com/photo-1549490349-8643362247b5',
        additionalImages: [],
        artisanId: artisan.id,
      },
    });
  }

  for (const product of demoProducts) {
    const { createdAt, ...data } = product;
    await prisma.product.upsert({
      where: { id: product.id },
      create: {
        ...data,
        artisanId: artisan.id,
        createdAt: new Date(createdAt),
        additionalImages: [],
      },
      update: {
        ...data,
        artisanId: artisan.id,
        createdAt: new Date(createdAt),
        additionalImages: [],
      },
    });
  }
  console.log(`Seed concluído. Admin: ${admin.email}. Obras de demonstração: ${demoProducts.length}.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());