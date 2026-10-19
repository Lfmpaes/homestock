// Populates the local database with varied sample household data for manual testing.
// Run with `bun run seed:sample` after the app has initialized the database at least once.
// Safe to rerun: existing categories, locations, and items (matched by name) are skipped.
const { resolve: resolvePath } = require("path") as typeof import("path");
const SqliteDatabase = require("better-sqlite3") as typeof import("better-sqlite3");
const inventory = require("../lib/inventory.ts") as typeof import("../lib/inventory");
const { runMigrations } = require("../lib/migrations.ts") as typeof import("../lib/migrations");

type SampleVariant = {
  brand: string | null;
  name: string;
  size?: string;
  unit?: string;
  barcode?: string;
};

type SampleEvent =
  | { daysAgo: number; buy: number; price?: number; expiresIn?: number; variant?: number; location?: string }
  | { daysAgo: number; use: number };

type SampleItem = {
  name: string;
  category: string;
  unit: string;
  target: number | null;
  minimum: number | null;
  location: string;
  notes?: string;
  archived?: boolean;
  variants: SampleVariant[];
  events: SampleEvent[];
};

const sampleDbPath = resolvePath(process.cwd(), process.env.DATABASE_PATH ?? "./data/homestock.db");
const sampleDb = new SqliteDatabase(sampleDbPath, { fileMustExist: true });
sampleDb.pragma("foreign_keys = ON");
runMigrations(sampleDb);

const today = new Date();

function dateOffset(days: number) {
  const date = new Date(today);
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function timestampDaysAgo(days: number) {
  const date = new Date(today);
  date.setDate(date.getDate() - days);
  date.setHours(9 + (days % 10), (days * 7) % 60, 0, 0);
  return date.toISOString().slice(0, 19).replace("T", " ");
}

const categoryTree: Array<{ name: string; key: "food" | "cleaning" | "custom"; icon: string; children: Array<[string, string]> }> = [
  {
    name: "Food",
    key: "food",
    icon: "kitchen",
    children: [
      ["Produce", "nutrition"],
      ["Frozen", "ac_unit"],
      ["Snacks", "cookie"],
      ["Breakfast", "breakfast_dining"],
      ["Condiments", "soup_kitchen"]
    ]
  },
  { name: "Cleaning", key: "cleaning", icon: "cleaning_services", children: [["General Cleaning", "mop"]] },
  { name: "Personal Care", key: "custom", icon: "spa", children: [["Oral Care", "dentistry"], ["Hair & Body", "shower"]] },
  { name: "Paper Goods", key: "custom", icon: "receipt_long", children: [] },
  { name: "Pet Supplies", key: "custom", icon: "pets", children: [] },
  { name: "Medicine Cabinet", key: "custom", icon: "medication", children: [] }
];

const sampleLocations: Array<[string, string]> = [
  ["Freezer", "Frozen food"],
  ["Kitchen Cabinet", "Snacks, breakfast, and condiments"],
  ["Under Kitchen Sink", "Dishwashing and kitchen cleaning"],
  ["Storage Closet", "Bulk paper goods and spare supplies"],
  ["Fruit Bowl", "Fresh produce on the counter"]
];

const items: SampleItem[] = [
  // Beverages
  {
    name: "Café em pó",
    category: "Beverages",
    unit: "package",
    target: 3,
    minimum: 1,
    location: "Pantry",
    variants: [
      { brand: "Pilão", name: "Café Pilão Tradicional", size: "500", unit: "g", barcode: "7896089011234" },
      { brand: "3 Corações", name: "Café 3 Corações Extraforte", size: "500", unit: "g" }
    ],
    events: [
      { daysAgo: 40, buy: 3, price: 18.9, expiresIn: 150 },
      { daysAgo: 30, use: 1 },
      { daysAgo: 18, use: 1 },
      { daysAgo: 12, buy: 1, price: 21.5, expiresIn: 170, variant: 1 },
      { daysAgo: 4, use: 1 }
    ]
  },
  {
    name: "Água mineral",
    category: "Beverages",
    unit: "bottle",
    target: 12,
    minimum: 4,
    location: "Pantry",
    variants: [{ brand: "Crystal", name: "Água Mineral Crystal sem gás", size: "1.5", unit: "l" }],
    events: [
      { daysAgo: 20, buy: 12, price: 2.79 },
      { daysAgo: 14, use: 5 },
      { daysAgo: 6, use: 4 }
    ]
  },
  {
    name: "Suco de laranja",
    category: "Beverages",
    unit: "bottle",
    target: 2,
    minimum: 1,
    location: "Refrigerator",
    variants: [{ brand: "Natural One", name: "Suco Natural One Laranja", size: "900", unit: "ml" }],
    events: [
      { daysAgo: 9, buy: 2, price: 14.99, expiresIn: 3 },
      { daysAgo: 5, use: 1 },
      { daysAgo: 1, use: 1 }
    ]
  },
  // Dairy
  {
    name: "Leite integral",
    category: "Dairy",
    unit: "l",
    target: 12,
    minimum: 4,
    location: "Pantry",
    notes: "Caixas de 1 L. Depois de aberto vai para a geladeira.",
    variants: [
      { brand: "Italac", name: "Leite UHT Integral Italac", size: "1", unit: "l" },
      { brand: "Piracanjuba", name: "Leite UHT Integral Piracanjuba", size: "1", unit: "l" }
    ],
    events: [
      { daysAgo: 25, buy: 12, price: 5.49, expiresIn: 60 },
      { daysAgo: 20, use: 3 },
      { daysAgo: 13, use: 4 },
      { daysAgo: 7, buy: 6, price: 5.99, expiresIn: 90, variant: 1 },
      { daysAgo: 2, use: 3 }
    ]
  },
  {
    name: "Iogurte natural",
    category: "Dairy",
    unit: "unit",
    target: 6,
    minimum: 2,
    location: "Refrigerator",
    variants: [{ brand: "Nestlé", name: "Iogurte Natural Nestlé", size: "170", unit: "g" }],
    events: [
      { daysAgo: 16, buy: 6, price: 3.29, expiresIn: -2 },
      { daysAgo: 10, use: 4 }
    ]
  },
  {
    name: "Queijo muçarela",
    category: "Dairy",
    unit: "g",
    target: 500,
    minimum: 150,
    location: "Refrigerator",
    variants: [{ brand: "Tirolez", name: "Muçarela Fatiada Tirolez", size: "150", unit: "g" }],
    events: [
      { daysAgo: 8, buy: 450, price: 0.07, expiresIn: 12 },
      { daysAgo: 3, use: 200 }
    ]
  },
  {
    name: "Manteiga",
    category: "Dairy",
    unit: "unit",
    target: 2,
    minimum: 1,
    location: "Refrigerator",
    variants: [{ brand: "Aviação", name: "Manteiga Aviação com Sal", size: "200", unit: "g" }],
    events: [
      { daysAgo: 35, buy: 2, price: 15.9, expiresIn: 45 },
      { daysAgo: 22, use: 1 },
      { daysAgo: 3, use: 1 }
    ]
  },
  {
    name: "Ovos",
    category: "Dairy",
    unit: "unit",
    target: 30,
    minimum: 6,
    location: "Refrigerator",
    variants: [{ brand: "Mantiqueira", name: "Ovos Brancos Grandes", size: "30", unit: "unit" }],
    events: [
      { daysAgo: 11, buy: 30, price: 0.6, expiresIn: 18 },
      { daysAgo: 9, use: 4 },
      { daysAgo: 6, use: 6 },
      { daysAgo: 2, use: 3 }
    ]
  },
  // Pantry staples
  {
    name: "Arroz branco",
    category: "Pantry Staples",
    unit: "kg",
    target: 10,
    minimum: 3,
    location: "Pantry",
    variants: [{ brand: "Tio João", name: "Arroz Tio João Tipo 1", size: "5", unit: "kg", barcode: "7893500020011" }],
    events: [
      { daysAgo: 45, buy: 10, price: 5.8, expiresIn: 300 },
      { daysAgo: 30, use: 2.5 },
      { daysAgo: 15, use: 2 },
      { daysAgo: 5, use: 1.5 }
    ]
  },
  {
    name: "Feijão carioca",
    category: "Pantry Staples",
    unit: "kg",
    target: 4,
    minimum: 1,
    location: "Pantry",
    variants: [{ brand: "Camil", name: "Feijão Carioca Camil", size: "1", unit: "kg" }],
    events: [
      { daysAgo: 28, buy: 4, price: 8.49, expiresIn: 240 },
      { daysAgo: 21, use: 1 },
      { daysAgo: 10, use: 1 },
      { daysAgo: 2, use: 1 }
    ]
  },
  {
    name: "Macarrão espaguete",
    category: "Pantry Staples",
    unit: "package",
    target: 4,
    minimum: 1,
    location: "Pantry",
    variants: [{ brand: "Barilla", name: "Spaghetti n.5 Barilla", size: "500", unit: "g" }],
    events: [{ daysAgo: 14, buy: 6, price: 7.99, expiresIn: 400 }]
  },
  {
    name: "Azeite de oliva",
    category: "Pantry Staples",
    unit: "bottle",
    target: 1,
    minimum: 1,
    location: "Pantry",
    variants: [{ brand: "Gallo", name: "Azeite Extra Virgem Gallo", size: "500", unit: "ml" }],
    events: [
      { daysAgo: 60, buy: 1, price: 39.9, expiresIn: 500 },
      { daysAgo: 1, use: 1 }
    ]
  },
  {
    name: "Açúcar refinado",
    category: "Pantry Staples",
    unit: "kg",
    target: 2,
    minimum: 1,
    location: "Pantry",
    variants: [{ brand: "União", name: "Açúcar Refinado União", size: "1", unit: "kg" }],
    events: [
      { daysAgo: 33, buy: 2, price: 4.99 },
      { daysAgo: 12, use: 0.5 }
    ]
  },
  {
    name: "Farinha de trigo",
    category: "Pantry Staples",
    unit: "kg",
    target: null,
    minimum: null,
    location: "Pantry",
    notes: "Sem meta definida: só para receitas ocasionais.",
    variants: [{ brand: "Dona Benta", name: "Farinha de Trigo Tradicional", size: "1", unit: "kg" }],
    events: [{ daysAgo: 50, buy: 1, price: 6.49, expiresIn: 120 }]
  },
  {
    name: "Sal refinado",
    category: "Pantry Staples",
    unit: "package",
    target: 1,
    minimum: 0,
    location: "Pantry",
    variants: [{ brand: "Cisne", name: "Sal Refinado Cisne", size: "1", unit: "kg" }],
    events: [{ daysAgo: 90, buy: 2, price: 3.49 }]
  },
  // Produce
  {
    name: "Banana",
    category: "Produce",
    unit: "kg",
    target: 2,
    minimum: 0.5,
    location: "Fruit Bowl",
    variants: [{ brand: null, name: "Banana prata", unit: "kg" }],
    events: [
      { daysAgo: 6, buy: 1.8, price: 6.99, expiresIn: 1 },
      { daysAgo: 3, use: 0.8 },
      { daysAgo: 1, use: 0.6 }
    ]
  },
  {
    name: "Tomate",
    category: "Produce",
    unit: "kg",
    target: 1,
    minimum: 0.3,
    location: "Refrigerator",
    variants: [{ brand: null, name: "Tomate italiano", unit: "kg" }],
    events: [
      { daysAgo: 5, buy: 1, price: 8.9, expiresIn: 4 },
      { daysAgo: 2, use: 0.4 }
    ]
  },
  {
    name: "Cebola",
    category: "Produce",
    unit: "kg",
    target: 1,
    minimum: 0.3,
    location: "Pantry",
    variants: [{ brand: null, name: "Cebola nacional", unit: "kg" }],
    events: [
      { daysAgo: 12, buy: 1, price: 5.49 },
      { daysAgo: 8, use: 0.5 },
      { daysAgo: 3, use: 0.5 }
    ]
  },
  {
    name: "Alho",
    category: "Produce",
    unit: "g",
    target: 200,
    minimum: 50,
    location: "Pantry",
    variants: [{ brand: null, name: "Alho a granel", unit: "g" }],
    events: [{ daysAgo: 10, buy: 200, price: 0.04 }]
  },
  // Frozen
  {
    name: "Peito de frango",
    category: "Frozen",
    unit: "kg",
    target: 3,
    minimum: 1,
    location: "Freezer",
    variants: [{ brand: "Sadia", name: "Filé de Peito de Frango Congelado", size: "1", unit: "kg" }],
    events: [
      { daysAgo: 24, buy: 3, price: 21.9, expiresIn: 200 },
      { daysAgo: 17, use: 1 },
      { daysAgo: 8, use: 1 }
    ]
  },
  {
    name: "Pão de queijo",
    category: "Frozen",
    unit: "package",
    target: 2,
    minimum: 1,
    location: "Freezer",
    variants: [{ brand: "Forno de Minas", name: "Pão de Queijo Tradicional", size: "400", unit: "g" }],
    events: [
      { daysAgo: 19, buy: 2, price: 16.9, expiresIn: 150 },
      { daysAgo: 4, use: 2 }
    ]
  },
  {
    name: "Sorvete",
    category: "Frozen",
    unit: "container",
    target: null,
    minimum: null,
    location: "Freezer",
    variants: [{ brand: "Kibon", name: "Sorvete Kibon Napolitano", size: "1.5", unit: "l" }],
    events: [{ daysAgo: 7, buy: 1, price: 29.9, expiresIn: 300 }]
  },
  // Snacks and breakfast
  {
    name: "Chocolate ao leite",
    category: "Snacks",
    unit: "unit",
    target: 3,
    minimum: 1,
    location: "Kitchen Cabinet",
    variants: [{ brand: "Lacta", name: "Chocolate Lacta ao Leite", size: "80", unit: "g" }],
    events: [
      { daysAgo: 15, buy: 4, price: 6.49, expiresIn: 120 },
      { daysAgo: 9, use: 2 }
    ]
  },
  {
    name: "Biscoito recheado",
    category: "Snacks",
    unit: "package",
    target: 4,
    minimum: 1,
    location: "Kitchen Cabinet",
    variants: [{ brand: "Bauducco", name: "Biscoito Recheado Chocolate", size: "140", unit: "g" }],
    events: [
      { daysAgo: 20, buy: 4, price: 3.99, expiresIn: 90 },
      { daysAgo: 13, use: 2 },
      { daysAgo: 5, use: 2 }
    ]
  },
  {
    name: "Pão de forma",
    category: "Breakfast",
    unit: "package",
    target: 2,
    minimum: 1,
    location: "Kitchen Cabinet",
    variants: [{ brand: "Wickbold", name: "Pão de Forma Integral Wickbold", size: "500", unit: "g" }],
    events: [
      { daysAgo: 4, buy: 2, price: 11.49, expiresIn: 5 },
      { daysAgo: 1, use: 1 }
    ]
  },
  {
    name: "Aveia em flocos",
    category: "Breakfast",
    unit: "package",
    target: 2,
    minimum: 1,
    location: "Kitchen Cabinet",
    variants: [{ brand: "Quaker", name: "Aveia em Flocos Finos Quaker", size: "250", unit: "g" }],
    events: [{ daysAgo: 30, buy: 2, price: 7.29, expiresIn: 180 }]
  },
  {
    name: "Ketchup",
    category: "Condiments",
    unit: "bottle",
    target: 1,
    minimum: 0,
    location: "Refrigerator",
    variants: [{ brand: "Heinz", name: "Ketchup Heinz Tradicional", size: "397", unit: "g" }],
    events: [{ daysAgo: 26, buy: 1, price: 12.9, expiresIn: 60 }]
  },
  {
    name: "Molho de tomate",
    category: "Condiments",
    unit: "unit",
    target: 6,
    minimum: 2,
    location: "Pantry",
    variants: [
      { brand: "Pomarola", name: "Molho de Tomate Pomarola Tradicional", size: "340", unit: "g" },
      { brand: "Quero", name: "Molho de Tomate Quero", size: "340", unit: "g" }
    ],
    events: [
      { daysAgo: 21, buy: 3, price: 3.79, expiresIn: 200 },
      { daysAgo: 21, buy: 3, price: 2.99, expiresIn: 25, variant: 1 },
      { daysAgo: 11, use: 2 },
      { daysAgo: 3, use: 1 }
    ]
  },
  // Cleaning
  {
    name: "Sabão em pó",
    category: "Laundry",
    unit: "box",
    target: 2,
    minimum: 1,
    location: "Laundry Room",
    variants: [{ brand: "Omo", name: "Sabão em Pó Omo Lavagem Perfeita", size: "1.6", unit: "kg" }],
    events: [
      { daysAgo: 55, buy: 2, price: 32.9 },
      { daysAgo: 30, use: 1 },
      { daysAgo: 2, use: 1 }
    ]
  },
  {
    name: "Amaciante",
    category: "Laundry",
    unit: "bottle",
    target: 2,
    minimum: 1,
    location: "Laundry Room",
    variants: [{ brand: "Comfort", name: "Amaciante Comfort Concentrado", size: "1", unit: "l" }],
    events: [
      { daysAgo: 40, buy: 2, price: 19.9 },
      { daysAgo: 16, use: 1 }
    ]
  },
  {
    name: "Alvejante",
    category: "Laundry",
    unit: "bottle",
    target: 1,
    minimum: 0,
    location: "Laundry Room",
    variants: [{ brand: "Vanish", name: "Tira Manchas Vanish Oxi Action", size: "1.5", unit: "l" }],
    events: [{ daysAgo: 70, buy: 1, price: 27.5 }]
  },
  {
    name: "Detergente de louça",
    category: "Kitchen Cleaning",
    unit: "bottle",
    target: 4,
    minimum: 2,
    location: "Under Kitchen Sink",
    variants: [
      { brand: "Ypê", name: "Lava-Louças Ypê Neutro", size: "500", unit: "ml", barcode: "7896098900208" },
      { brand: "Limpol", name: "Detergente Limpol Neutro", size: "500", unit: "ml" }
    ],
    events: [
      { daysAgo: 32, buy: 4, price: 2.49 },
      { daysAgo: 22, use: 1 },
      { daysAgo: 12, use: 1 },
      { daysAgo: 9, buy: 2, price: 2.19, variant: 1 },
      { daysAgo: 3, use: 1 }
    ]
  },
  {
    name: "Esponja de louça",
    category: "Kitchen Cleaning",
    unit: "unit",
    target: 6,
    minimum: 2,
    location: "Under Kitchen Sink",
    variants: [{ brand: "Scotch-Brite", name: "Esponja Multiuso Scotch-Brite", size: "4", unit: "unit" }],
    events: [
      { daysAgo: 36, buy: 4, price: 2.25 },
      { daysAgo: 24, use: 1 },
      { daysAgo: 12, use: 1 },
      { daysAgo: 1, use: 1 }
    ]
  },
  {
    name: "Desinfetante",
    category: "Bathroom Cleaning",
    unit: "bottle",
    target: 2,
    minimum: 1,
    location: "Bathroom Cabinet",
    variants: [{ brand: "Pinho Sol", name: "Desinfetante Pinho Sol Original", size: "1", unit: "l" }],
    events: [{ daysAgo: 27, buy: 3, price: 11.9 }]
  },
  {
    name: "Água sanitária",
    category: "Bathroom Cleaning",
    unit: "bottle",
    target: 2,
    minimum: 1,
    location: "Laundry Room",
    variants: [{ brand: "Qboa", name: "Água Sanitária Qboa", size: "2", unit: "l" }],
    events: [
      { daysAgo: 48, buy: 2, price: 7.9 },
      { daysAgo: 29, use: 1 },
      { daysAgo: 6, use: 1 }
    ]
  },
  {
    name: "Limpador multiuso",
    category: "General Cleaning",
    unit: "bottle",
    target: 2,
    minimum: 1,
    location: "Under Kitchen Sink",
    variants: [{ brand: "Veja", name: "Veja Multiuso Original", size: "500", unit: "ml" }],
    events: [
      { daysAgo: 23, buy: 2, price: 8.49 },
      { daysAgo: 10, use: 1 }
    ]
  },
  {
    name: "Saco de lixo",
    category: "General Cleaning",
    unit: "roll",
    target: 3,
    minimum: 1,
    location: "Storage Closet",
    variants: [{ brand: "Dover Roll", name: "Saco de Lixo 50 L", size: "30", unit: "unit" }],
    events: [
      { daysAgo: 44, buy: 2, price: 14.9 },
      { daysAgo: 20, use: 1 }
    ]
  },
  // Personal care
  {
    name: "Pasta de dente",
    category: "Oral Care",
    unit: "unit",
    target: 3,
    minimum: 1,
    location: "Bathroom Cabinet",
    variants: [{ brand: "Colgate", name: "Creme Dental Colgate Total 12", size: "90", unit: "g" }],
    events: [
      { daysAgo: 38, buy: 3, price: 9.99, expiresIn: 600 },
      { daysAgo: 20, use: 1 }
    ]
  },
  {
    name: "Fio dental",
    category: "Oral Care",
    unit: "unit",
    target: 2,
    minimum: 1,
    location: "Bathroom Cabinet",
    variants: [{ brand: "Oral-B", name: "Fio Dental Oral-B Essential", size: "50", unit: "m" }],
    events: [{ daysAgo: 52, buy: 2, price: 11.9 }]
  },
  {
    name: "Shampoo",
    category: "Hair & Body",
    unit: "bottle",
    target: 2,
    minimum: 1,
    location: "Bathroom Cabinet",
    variants: [{ brand: "Seda", name: "Shampoo Seda Cachos Definidos", size: "325", unit: "ml" }],
    events: [
      { daysAgo: 42, buy: 2, price: 13.49 },
      { daysAgo: 15, use: 1 }
    ]
  },
  {
    name: "Sabonete",
    category: "Hair & Body",
    unit: "unit",
    target: 8,
    minimum: 3,
    location: "Bathroom Cabinet",
    variants: [{ brand: "Dove", name: "Sabonete Dove Original", size: "90", unit: "g" }],
    events: [
      { daysAgo: 34, buy: 8, price: 3.49 },
      { daysAgo: 25, use: 2 },
      { daysAgo: 14, use: 2 },
      { daysAgo: 4, use: 2 }
    ]
  },
  {
    name: "Desodorante",
    category: "Hair & Body",
    unit: "unit",
    target: 2,
    minimum: 1,
    location: "Bathroom Cabinet",
    variants: [{ brand: "Rexona", name: "Desodorante Aerosol Rexona Men", size: "150", unit: "ml" }],
    events: [
      { daysAgo: 31, buy: 2, price: 17.9 },
      { daysAgo: 7, use: 2 }
    ]
  },
  // Paper goods
  {
    name: "Papel higiênico",
    category: "Paper Goods",
    unit: "roll",
    target: 24,
    minimum: 8,
    location: "Storage Closet",
    variants: [{ brand: "Neve", name: "Papel Higiênico Neve Folha Dupla", size: "12", unit: "roll" }],
    events: [
      { daysAgo: 29, buy: 24, price: 2.1 },
      { daysAgo: 22, use: 6 },
      { daysAgo: 14, use: 6 },
      { daysAgo: 5, use: 5 }
    ]
  },
  {
    name: "Papel toalha",
    category: "Paper Goods",
    unit: "roll",
    target: 4,
    minimum: 2,
    location: "Storage Closet",
    variants: [{ brand: "Snob", name: "Papel Toalha Snob", size: "2", unit: "roll" }],
    events: [
      { daysAgo: 18, buy: 4, price: 4.9 },
      { daysAgo: 6, use: 1 }
    ]
  },
  {
    name: "Guardanapo",
    category: "Paper Goods",
    unit: "package",
    target: 2,
    minimum: 1,
    location: "Kitchen Cabinet",
    variants: [{ brand: "Kitchen", name: "Guardanapo de Papel", size: "50", unit: "unit" }],
    events: [{ daysAgo: 25, buy: 3, price: 3.99 }]
  },
  // Pets
  {
    name: "Ração para cachorro",
    category: "Pet Supplies",
    unit: "kg",
    target: 15,
    minimum: 3,
    location: "Storage Closet",
    notes: "Porção diária: 300 g.",
    variants: [{ brand: "Golden", name: "Ração Golden Adulto Frango e Arroz", size: "15", unit: "kg" }],
    events: [
      { daysAgo: 37, buy: 15, price: 11.3, expiresIn: 240 },
      { daysAgo: 25, use: 4 },
      { daysAgo: 13, use: 4 },
      { daysAgo: 1, use: 4 }
    ]
  },
  {
    name: "Areia para gato",
    category: "Pet Supplies",
    unit: "package",
    target: 2,
    minimum: 1,
    location: "Laundry Room",
    variants: [{ brand: "Pipicat", name: "Areia Higiênica Pipicat Classic", size: "4", unit: "kg" }],
    events: [{ daysAgo: 0, buy: 2, price: 12.9 }]
  },
  // Medicine
  {
    name: "Paracetamol",
    category: "Medicine Cabinet",
    unit: "box",
    target: 1,
    minimum: 1,
    location: "Bathroom Cabinet",
    variants: [{ brand: "Tylenol", name: "Tylenol 750 mg", size: "20", unit: "unit" }],
    events: [{ daysAgo: 80, buy: 1, price: 22.9, expiresIn: 20 }]
  },
  {
    name: "Curativo adesivo",
    category: "Medicine Cabinet",
    unit: "box",
    target: 1,
    minimum: 0,
    location: "Bathroom Cabinet",
    variants: [{ brand: "Band-Aid", name: "Band-Aid Transparente", size: "40", unit: "unit" }],
    events: [{ daysAgo: 100, buy: 1, price: 14.5, expiresIn: 400 }]
  },
  // Archived item, for testing the archived filter
  {
    name: "Leite de soja",
    category: "Beverages",
    unit: "l",
    target: 2,
    minimum: 1,
    location: "Pantry",
    archived: true,
    notes: "Paramos de comprar.",
    variants: [{ brand: "Ades", name: "Ades Original", size: "1", unit: "l" }],
    events: [{ daysAgo: 95, buy: 2, price: 8.99, expiresIn: 30 }]
  }
];

const manualShoppingItems: Array<{ item: string | null; quantity: number; notes: string }> = [
  { item: "Azeite de oliva", quantity: 1, notes: "Comprar o de 750 ml se estiver em promoção" },
  { item: null, quantity: 1, notes: "Pilhas AA" },
  { item: null, quantity: 2, notes: "Lâmpada LED 9W" }
];

function ensureCategories() {
  const findTop = sampleDb.prepare("SELECT id FROM categories WHERE name = ? AND parent_category_id IS NULL");
  const findChild = sampleDb.prepare("SELECT id FROM categories WHERE name = ? AND parent_category_id = ?");
  const nextSort = sampleDb.prepare("SELECT COALESCE(MAX(sort_order), 0) + 1 as next FROM categories WHERE parent_category_id IS ?");
  const insert = sampleDb.prepare(
    "INSERT INTO categories (name, category_key, parent_category_id, icon, sort_order) VALUES (?, ?, ?, ?, ?)"
  );

  for (const group of categoryTree) {
    let parent = findTop.get(group.name) as { id: number } | undefined;
    if (!parent) {
      const sort = (nextSort.get(null) as { next: number }).next;
      parent = { id: Number(insert.run(group.name, group.key, null, group.icon, sort).lastInsertRowid) };
    }
    for (const [childName, icon] of group.children) {
      if (findChild.get(childName, parent.id)) continue;
      const sort = (nextSort.get(parent.id) as { next: number }).next;
      insert.run(childName, group.key, parent.id, icon, sort);
    }
  }
}

function ensureLocations() {
  const insert = sampleDb.prepare("INSERT OR IGNORE INTO storage_locations (name, description) VALUES (?, ?)");
  for (const [name, description] of sampleLocations) insert.run(name, description);
}

function lookupId(table: "categories" | "storage_locations", name: string) {
  const row = sampleDb.prepare(`SELECT id FROM ${table} WHERE name = ? ORDER BY id LIMIT 1`).get(name) as { id: number } | undefined;
  if (!row) throw new Error(`Missing ${table} row named "${name}".`);
  return row.id;
}

function maxMovementId() {
  return (sampleDb.prepare("SELECT COALESCE(MAX(id), 0) as id FROM inventory_movements").get() as { id: number }).id;
}

// Stock mutations stamp CURRENT_TIMESTAMP; spread sample history over past days instead.
function backdate(fromMovementId: number, daysAgo: number) {
  const timestamp = timestampDaysAgo(daysAgo);
  sampleDb.prepare("UPDATE inventory_movements SET created_at = ? WHERE id > ?").run(timestamp, fromMovementId);
}

// addItemStock always stocks the preferred variant; temporarily prefer another one for alternate-brand purchases.
function withPreferredVariant<T>(itemTypeId: number, variantId: number, run: () => T) {
  const preferred = sampleDb.prepare("SELECT id FROM product_variants WHERE item_type_id = ? AND preferred = 1").get(itemTypeId) as
    | { id: number }
    | undefined;
  const setPreferred = (id: number) => {
    sampleDb.prepare("UPDATE product_variants SET preferred = CASE WHEN id = ? THEN 1 ELSE 0 END WHERE item_type_id = ?").run(id, itemTypeId);
  };
  setPreferred(variantId);
  try {
    return run();
  } finally {
    if (preferred) setPreferred(preferred.id);
  }
}

function seedItem(item: SampleItem) {
  const existing = sampleDb.prepare("SELECT id FROM item_types WHERE name = ?").get(item.name);
  if (existing) return false;

  const categoryId = lookupId("categories", item.category);
  const locationId = lookupId("storage_locations", item.location);
  const firstEventDays = Math.max(...item.events.map((event) => event.daysAgo), 0);
  const createdAt = timestampDaysAgo(firstEventDays + 1);

  const itemTypeId = Number(
    sampleDb
      .prepare(
        `INSERT INTO item_types
          (category_id, name, control_unit, target_quantity, minimum_quantity, default_location_id, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(categoryId, item.name, item.unit, item.target, item.minimum, locationId, item.notes ?? null, createdAt, createdAt)
      .lastInsertRowid
  );

  const variantIds = item.variants.map((variant, index) =>
    Number(
      sampleDb
        .prepare(
          `INSERT INTO product_variants
            (item_type_id, brand, commercial_name, package_size, package_unit, barcode, preferred, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          itemTypeId,
          variant.brand,
          variant.name,
          variant.size ?? null,
          variant.unit ?? null,
          variant.barcode ?? null,
          index === 0 ? 1 : 0,
          createdAt,
          createdAt
        ).lastInsertRowid
    )
  );

  const events = [...item.events].sort((a, b) => b.daysAgo - a.daysAgo);
  for (const event of events) {
    const before = maxMovementId();
    if ("buy" in event) {
      const purchase = () =>
        inventory.addItemStock(sampleDb, {
          itemTypeId,
          quantity: event.buy,
          locationId: event.location ? lookupId("storage_locations", event.location) : null,
          purchaseDate: dateOffset(-event.daysAgo),
          expirationDate: event.expiresIn === undefined ? null : dateOffset(event.expiresIn),
          unitPrice: event.price ?? null,
          movementType: "purchase",
          reason: "Purchase recorded",
          userId: null
        });
      const result = event.variant ? withPreferredVariant(itemTypeId, variantIds[event.variant], purchase) : purchase();
      sampleDb.prepare("UPDATE inventory_batches SET created_at = ?, updated_at = ? WHERE id = ?").run(
        timestampDaysAgo(event.daysAgo),
        timestampDaysAgo(event.daysAgo),
        result.batchId
      );
    } else {
      inventory.adjustItemStock(sampleDb, { itemTypeId, delta: -event.use, reason: "Quick update", userId: null });
    }
    backdate(before, event.daysAgo);
  }

  if (item.archived) sampleDb.prepare("UPDATE item_types SET is_archived = 1 WHERE id = ?").run(itemTypeId);
  return true;
}

function seedManualShoppingItems() {
  const exists = sampleDb.prepare("SELECT id FROM shopping_list_items WHERE source = 'manual' AND notes = ? AND status = 'open'");
  const insert = sampleDb.prepare(
    "INSERT INTO shopping_list_items (item_type_id, source, requested_quantity, notes) VALUES (?, 'manual', ?, ?)"
  );
  for (const entry of manualShoppingItems) {
    if (exists.get(entry.notes)) continue;
    const itemTypeId = entry.item
      ? ((sampleDb.prepare("SELECT id FROM item_types WHERE name = ?").get(entry.item) as { id: number } | undefined)?.id ?? null)
      : null;
    insert.run(itemTypeId, entry.quantity, entry.notes);
  }
}

const seed = sampleDb.transaction(() => {
  ensureCategories();
  ensureLocations();
  let created = 0;
  for (const item of items) if (seedItem(item)) created += 1;
  seedManualShoppingItems();
  return created;
});

const created = seed();
console.log(`Sample data ready: ${created} new item(s) added, ${items.length - created} already present.`);
sampleDb.close();
