import type { StockStatus } from "./stock";

export const locales = ["en", "pt-BR"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";
export const localeCookieName = "homestock_locale";

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (locales as readonly string[]).includes(value);
}

/**
 * Picks the best supported locale from an Accept-Language header value.
 * Any Portuguese variant maps to pt-BR; everything else falls back to English.
 */
export function localeFromAcceptLanguage(header: string | null | undefined): Locale {
  if (!header) return defaultLocale;
  const languages = header
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().split(";");
      const quality = params.find((param) => param.trim().startsWith("q="));
      return { tag: tag.toLowerCase(), q: quality ? Number(quality.trim().slice(2)) || 0 : 1 };
    })
    .sort((a, b) => b.q - a.q);

  for (const { tag } of languages) {
    if (tag.startsWith("pt")) return "pt-BR";
    if (tag.startsWith("en")) return "en";
  }
  return defaultLocale;
}

const en = {
  meta: {
    description: "Home supplies inventory"
  },
  offline: {
    title: "You're offline",
    banner: "Showing saved pages. Changes are disabled until you reconnect.",
    pageTitle: "This page isn't saved yet",
    pageMessage: "You're offline and this page hasn't been opened on this device before. Reconnect to open it, or go back to a page you've already seen.",
    retry: "Try again",
    openHome: "Open Home"
  },
  nav: {
    home: "Home",
    inventory: "Inventory",
    list: "List",
    history: "History",
    settings: "Settings",
    homeSupplies: "Home supplies",
    signOut: "Sign out"
  },
  common: {
    back: "Back",
    save: "Save",
    archive: "Archive",
    restore: "Restore",
    archived: "Archived",
    notes: "Notes",
    note: "Note",
    optional: "Optional",
    item: "Item",
    category: "Category",
    unit: "Unit",
    location: "Location",
    quantity: "Quantity",
    keepOnHand: "Keep on hand",
    restockAt: "Restock at",
    inStock: "In stock",
    notSet: "Not set",
    noUsualSpot: "No usual spot",
    addItem: "Add item",
    addPurchase: "Add purchase",
    buy: (quantity: number) => `Buy ${quantity}`
  },
  status: {
    adequate: "Enough",
    below_target: "Restock Soon",
    low: "Low Stock",
    out_of_stock: "Out of Stock",
    not_configured: "No Reminder"
  } satisfies Record<StockStatus, string>,
  units: {
    unit: "Unit",
    package: "Package",
    box: "Box",
    bottle: "Bottle",
    container: "Container",
    can: "Can",
    kg: "Kilogram",
    g: "Gram",
    l: "Liter",
    ml: "Milliliter",
    roll: "Roll",
    pair: "Pair",
    other: "Other"
  } as Record<string, string>,
  /** Short unit text shown next to quantities. Missing values fall back to the stored unit. */
  unitShort: {} as Record<string, string>,
  movements: {
    initial_stock: "Added item",
    quick_add: "Added stock",
    quick_consume: "Used item",
    purchase: "Added purchase",
    shopping_confirmed: "Bought from list",
    correction: "Corrected amount",
    finished: "Finished",
    discarded: "Thrown away",
    expired: "Expired",
    transfer: "Moved",
    transfer_out: "Moved out",
    transfer_in: "Moved in",
    reversal: "Undone",
    fallback: "Updated stock"
  } as Record<string, string> & { fallback: string },
  auth: {
    username: "Username",
    password: "Password",
    loginEyebrow: "Welcome back",
    loginTitle: "Sign in to HomeStock",
    loginSubtitle: "Enter your username and password.",
    signIn: "Sign in",
    setupEyebrow: "Welcome",
    setupTitle: "Create your account",
    setupSubtitle: "Your home supplies start here.",
    displayName: "Display name",
    displayNamePlaceholder: "Home manager",
    createAccount: "Create account"
  },
  dashboard: {
    title: "Home",
    shoppingList: "Shopping list",
    statItems: "Items",
    statInStock: "In stock",
    statRestockSoon: "Restock soon",
    statOutOfStock: "Out of stock",
    restockSoon: "Restock soon",
    restockSoonSubtitle: "Items that are running low.",
    noLowStock: "No low-stock items yet.",
    recentChanges: "Recent changes",
    noRecentChanges: "Changes appear here after you update stock."
  },
  inventory: {
    title: "Inventory",
    archivedTitle: "Archived items",
    itemCount: (count: number) => `${count} ${count === 1 ? "item" : "items"} in your home.`,
    archivedCount: (count: number) => `${count} archived ${count === 1 ? "item" : "items"}.`,
    showActive: "Show active items",
    showArchived: "Show archived items",
    activeItems: "Active items",
    archived: "Archived",
    searchPlaceholder: "Search items...",
    categoryFilter: "Category filter",
    food: "Food",
    cleaning: "Cleaning",
    filter: "Filter",
    showAllCategories: "Show all categories",
    all: "All",
    noArchived: "No archived items.",
    emptyState: "Add your first item to start keeping count.",
    viewActive: "View active items",
    currentStock: "Current stock",
    notSet: "not set",
    decrease: (name: string) => `Decrease ${name}`,
    increase: (name: string) => `Increase ${name}`,
    details: "Details"
  },
  addPage: {
    title: "Add to inventory",
    purchaseSubtitle: "Add what you bought to your stock.",
    itemSubtitle: "Save something new you keep at home.",
    modeLabel: "Add inventory mode",
    firstItemFirst: "Add your first item before adding a purchase."
  },
  itemForm: {
    subtitle: "Start with the basics. You can add more details later.",
    namePlaceholder: "Milk, rice, dishwashing liquid",
    brand: "Brand",
    nameOnPackage: "Name on package",
    nameOnPackagePlaceholder: "Same as item name",
    initialQuantity: "Initial quantity",
    image: "Image",
    choosePhoto: "Choose photo",
    packageSize: "Package size",
    packageSizePlaceholder: "1, 500, 3",
    packageUnit: "Package unit",
    packageUnitPlaceholder: "L, ml, kg",
    saveItem: "Save item"
  },
  purchaseForm: {
    subtitle: "Add what you bought to your stock.",
    usualSpot: "Usual spot",
    purchaseDate: "Purchase date",
    expirationDate: "Expiration date",
    unitPrice: "Unit price",
    brandOrVersion: "Brand or version",
    usualOption: (label: string) => `${label} (usual)`,
    newBrandOrVersion: "New brand or version...",
    newHint: "Describe what you bought. It is saved under this item.",
    makeUsual: "Make this the usual choice"
  },
  shoppingForm: {
    title: "Add to list",
    subtitle: "Add a saved item or a quick note.",
    savedItem: "Saved item",
    noSavedItem: "No saved item",
    notePlaceholder: "e.g. vinegar for cleaning",
    submit: "Add to list"
  },
  itemDetail: {
    subtitle: "Stock, saved products, and item details.",
    saved: "Item details saved.",
    restored: "Item restored to active inventory.",
    noNotes: "No notes for this item.",
    savedProducts: "Brands & sizes",
    savedProductsSubtitle: "Brands, flavors, and package sizes counted under this item.",
    usuallyBuy: "Usually buy",
    packageNotSet: "Package details not set",
    nextExpiration: (date: string) => `Next expiration: ${date}`,
    quantityInStock: (quantity: number) => `${quantity} in stock`,
    noProducts: "No active brands or sizes yet.",
    restoreTitle: "Restore item",
    restoreSubtitle: "Bring this item back to inventory without changing its stock or history.",
    detailsTitle: "Item details",
    detailsSubtitle: "Update how this household item is organized and when to restock it.",
    usualSpot: "Usual spot",
    replaceImage: "Replace image",
    chooseNewPhoto: "Choose a new photo",
    removeImage: "Remove the current item image",
    saveChanges: "Save changes",
    archiveTitle: "Archive item",
    archiveSubtitle: "Hide it from active inventory while preserving stock records and history."
  },
  variants: {
    added: "Brand or version added.",
    updated: "Brand or version saved.",
    preferred: "Usual choice updated.",
    archived: "Brand or version archived. Its history is kept.",
    restored: "Brand or version restored.",
    addTitle: "Add brand or size",
    addSubtitle: "Add another brand, flavor, or package size you buy.",
    brand: "Brand",
    nameOnPackage: "Name on package",
    namePlaceholder: "Same as item name",
    versionName: "Flavor, scent, or version",
    versionPlaceholder: "Whole, lavender, sensitive",
    barcode: "Barcode",
    barcodePlaceholder: "Optional, typed by hand",
    photo: "Photo",
    choosePhoto: "Choose photo",
    chooseNewPhoto: "Choose a new photo",
    removePhoto: "Remove the current photo",
    makeUsual: "Make this the usual choice",
    setUsual: "Set as usual",
    edit: "Edit",
    editLabel: (name: string) => `Edit ${name}`,
    barcodeLine: (barcode: string) => `Barcode: ${barcode}`,
    archiveHelp: "Archive it once its stock is used up. Its history stays.",
    archivedTitle: "Archived brands & sizes",
    archivedSubtitle: "Kept for history. Restore one to use it again.",
    add: "Add",
    save: "Save"
  },
  history: {
    title: "History",
    empty: "No activity yet.",
    to: "to",
    by: (name: string) => `by ${name}`,
    undo: "Undo",
    undoLabel: (what: string) => `Undo: ${what}`,
    undoHelp: "Adds a new entry that cancels this one. Nothing is deleted.",
    undoneChip: "Undone",
    undoes: (what: string) => `Cancels: ${what}`,
    moveLine: (quantity: number, from: string, to: string) => `${quantity} from ${from} to ${to}`,
    totalUnchanged: "Item total unchanged",
    notice: { undone: "Change undone." },
    notSet: "not set",
    changed: (field: string, from: string, to: string) => `${field}: ${from} → ${to}`,
    photoAdded: "Photo added",
    photoRemoved: "Photo removed",
    photoChanged: "Photo changed",
    automatic: "Moved automatically",
    events: {
      item_updated: "Item details changed",
      item_archived: "Item archived",
      item_restored: "Item restored",
      variant_created: "Brand or size added",
      variant_updated: "Brand or size changed",
      variant_archived: "Brand or size archived",
      variant_restored: "Brand or size restored",
      variant_preferred: "Usual choice changed",
      batch_updated: "Stock details changed",
      fallback: "Details changed"
    } as Record<string, string> & { fallback: string },
    fields: {
      name: "Name",
      category: "Group",
      unit: "Unit",
      target: "Keep on hand",
      minimum: "Restock at",
      usualSpot: "Usual spot",
      notes: "Notes",
      brand: "Brand",
      version: "Flavor, scent, or version",
      packageSize: "Package size",
      packageUnit: "Package unit",
      barcode: "Barcode",
      purchaseDate: "Purchase date",
      expirationDate: "Expiration date",
      unitPrice: "Price each"
    } as Record<string, string>
  },
  batches: {
    title: "What you have",
    subtitle: "Each purchase or count of this item, where it is, and when it expires.",
    empty: "Nothing in stock right now.",
    showFinished: (count: number) => `Show finished (${count})`,
    hideFinished: "Hide finished",
    finishedChip: "Finished",
    archivedChip: "Archived brand",
    noSpot: "No storage spot",
    bought: (date: string) => `Bought ${date}`,
    expires: (date: string) => `Expires ${date}`,
    price: (price: string) => `${price} each`,
    change: "Change",
    changeLabel: (name: string) => `Change ${name}`,
    archivedNote: "Restore this brand or size to change its stock.",
    itemArchivedNote: "Restore this item to change its stock.",
    setAmountTitle: "Set exact amount",
    amountNow: "Amount now",
    reason: "Why are you changing it?",
    reasonPlaceholder: "Recounted the shelf",
    saveAmount: "Save amount",
    finishTitle: "Mark as finished",
    finishHelp: "Use up everything that is left here.",
    finish: "Mark as finished",
    disposeTitle: "Thrown away or expired",
    disposeKind: "What happened",
    thrownAway: "Thrown away",
    expiredOption: "Expired",
    howMany: "How many",
    noteOptional: "Note (optional)",
    disposeSubmit: "Record",
    moveTitle: "Move to another spot",
    moveTo: "Move to",
    chooseSpot: "Choose a spot",
    move: "Move",
    noOtherSpot: "Add another storage spot in Settings to move stock.",
    editTitle: "Edit details",
    saveDetails: "Save details",
    detailsHelp: "The amount and the spot change through the actions above.",
    recentTitle: "Recent changes",
    recentSubtitle: "The latest changes to this item. Undo adds an entry that cancels a change.",
    viewHistory: "See all history",
    notices: {
      amountSet: "Amount saved.",
      finished: "Marked as finished.",
      discarded: "Recorded as thrown away.",
      expired: "Recorded as expired.",
      moved: "Stock moved.",
      detailsSaved: "Details saved.",
      undone: "Change undone."
    }
  },
  expiration: {
    expired: "Expired",
    expiringSoon: "Expires soon",
    expiresToday: "Expires today",
    expiresTomorrow: "Expires tomorrow",
    expiresInDays: (days: number) => `Expires in ${days} days`,
    expiredOn: (date: string) => `Expired on ${date}`,
    expiredYesterday: "Expired yesterday",
    expiredDaysAgo: (days: number) => `Expired ${days} days ago`,
    useFirst: "Use this first",
    useFirstHelp: "It is the next one to expire.",
    expiredHelp: "Check it before using. If you throw it away, record it under Change.",
    quantityExpired: (quantity: string) => `Expired: ${quantity}`,
    quantityExpiringSoon: (quantity: string) => `Expires soon: ${quantity}`,
    sectionTitle: "Use soon",
    sectionSubtitle: (days: number) => `Expired, or expiring in the next ${days} days.`,
    expiredGroup: (count: number) => `Expired (${count})`,
    expiringSoonGroup: (count: number) => `Expires soon (${count})`,
    showMore: (count: number) => `Show ${count} more`,
    empty: "Nothing is close to its expiration date."
  },
  shopping: {
    title: "Shopping list",
    openList: "Open list",
    itemCount: (count: number) => `${count} ${count === 1 ? "item" : "items"} to buy.`,
    addedByYou: "Added by you",
    youHave: (quantity: number) => `you have ${quantity}`,
    keep: (quantity: number) => ` / keep ${quantity}`,
    purchased: "Purchased",
    hide: "Hide",
    usuallyBuy: (product: string) => `Usually buy: ${product}`,
    empty: "Your shopping list is clear.",
    copyAsText: "Copy as text",
    // Shopping list (WP5)
    suggested: "Suggested",
    reasonLow: "Added because stock is low",
    amountChanged: (suggested: number) => `You changed the amount (suggested ${suggested})`,
    bought: "Bought",
    done: "Done",
    edit: "Edit",
    remove: "Remove from list",
    changeAmount: "Change amount",
    amountToBuy: "Amount to buy",
    amountHelp: (suggested: number) => `Suggested: ${suggested}. Choose the same amount to go back to the suggestion.`,
    detailsSummary: "Brand, spot, dates, and price",
    boughtQuantity: "How many did you buy?",
    editSummary: "Edit",
    editItemLabel: (name: string) => `Edit ${name}`,
    noteOrName: "Name or note",
    hiddenTitle: "Hidden suggestions",
    hiddenSubtitle: (count: number) => `${count} hidden ${count === 1 ? "suggestion" : "suggestions"}. Bring one back to see it on your list.`,
    restore: "Restore",
    boughtTitle: "Recently bought",
    boughtSubtitle: (days: number) => `Bought in the last ${days} days. Put one back if you need it again.`,
    putBack: "Put back on list",
    boughtQuantityLine: (quantity: number) => `${quantity} bought`,
    stockStays: "The stock you added stays. If it was a mistake, undo it from History.",
    filterLabel: "Filter by group",
    all: "All",
    otherGroup: "Other",
    groupByGroup: "Show by group",
    oneList: "Show one list",
    emptyFiltered: "Nothing to buy in this group.",
    shareTitle: "Share or print",
    downloadText: "Text file",
    downloadCsv: "CSV file",
    printView: "Print list",
    printTitle: "Print shopping list",
    printNow: "Print",
    backToList: "Back to list",
    textFilename: "homestock-shopping-list.txt",
    csvFilename: "homestock-shopping-list.csv",
    csvHeader: ["Item", "Group", "Amount to buy", "In stock", "Keep on hand", "Usually buy", "Notes"]
  },
  settings: {
    title: "Settings",
    account: "Account",
    usernameLine: (username: string) => `Username: ${username}`,
    appearance: "Appearance",
    appearanceSubtitle: "Choose the look you prefer.",
    themePreference: "Theme preference",
    themeSystem: "System",
    themeLight: "Light",
    themeDark: "Dark",
    language: "Language",
    languageSubtitle: "Choose the language used on this device.",
    languageApply: "Apply",
    householdSetup: "Household setup",
    groupsTitle: "Household groups",
    groupsCardSubtitle: "Food, cleaning, and other groups used when adding items.",
    spotsTitle: "Storage spots",
    spotsCardSubtitle: "Usual places like pantry, refrigerator, and laundry room.",
    activeCount: (count: number) => `${count} active`,
    dataExport: "Data export",
    dataExportSubtitle: "Download a spreadsheet of your items.",
    downloadList: "Download list"
  },
  groups: {
    pageSubtitle: "Organize the choices used when adding items.",
    addTitle: "Add groups",
    addSubtitle: "Create broad groups, then smaller groups inside them.",
    newGroup: "New group",
    newGroupPlaceholder: "Pets, baby, garden",
    addGroup: "Add group",
    newSmallerGroup: "New smaller group",
    newSmallerGroupPlaceholder: "Snacks, floor care",
    inside: "Inside",
    addSmallerGroup: "Add smaller group",
    currentTitle: "Current groups",
    currentSubtitle: "Rename groups or move smaller groups between top-level groups.",
    group: "Group",
    smallerGroup: "Smaller group",
    topLevel: "Top level",
    putAway: "Put away"
  },
  spots: {
    pageSubtitle: "Manage the usual places used for purchases and items.",
    addTitle: "Add storage spots",
    addSubtitle: "Keep the usual places easy to choose when adding purchases.",
    newSpot: "New spot",
    newSpotPlaceholder: "Freezer, garage shelf",
    addSpot: "Add spot",
    currentTitle: "Current spots",
    currentSubtitle: "Rename places or put away ones you no longer use.",
    spot: "Spot",
    putAway: "Put away"
  },
  account: {
    title: "Account & security",
    pageSubtitle: "Your password, signed-in devices, and account.",
    cardSubtitle: "Password, signed-in devices, and deleting your account.",
    errors: {
      usernameTooShort: "Use at least 3 characters for the username.",
      passwordTooShort: "Use at least 8 characters for the password.",
      passwordTooLong: "That password is too long. Use 200 characters or fewer.",
      passwordMismatch: "The new password and its confirmation do not match.",
      invalidCredentials: "Invalid username or password.",
      currentPasswordWrong: "Your current password is not correct.",
      tooManyAttempts: "Too many attempts. Wait about 15 minutes and try again.",
      confirmationMismatch: "The confirmation does not match your username.",
      sessionNotFound: "That device is no longer signed in.",
      accountExists: "An account already exists. Sign in instead."
    } as Record<string, string>,
    saved: {
      password: "Password changed. Your other devices were signed out.",
      sessionRevoked: "Device signed out.",
      otherSessionsRevoked: "Other devices signed out."
    } as Record<string, string>,
    passwordTitle: "Change password",
    passwordSubtitle: "Pick a new password. Other devices will be signed out.",
    currentPassword: "Current password",
    newPassword: "New password",
    newPasswordHint: "At least 8 characters.",
    confirmPassword: "Repeat new password",
    savePassword: "Change password",
    devicesTitle: "Signed-in devices",
    devicesSubtitle: "Devices that are currently signed in to your account.",
    thisDevice: "This device",
    unknownDevice: "Unknown device",
    deviceName: (browser: string | null, os: string | null) =>
      browser && os ? `${browser} on ${os}` : browser ?? os ?? "Unknown device",
    signedInOn: (date: string) => `Signed in ${date}`,
    lastActive: (date: string) => `Last active ${date}`,
    signOutDevice: "Sign out",
    signOutOthers: "Sign out other devices",
    noOtherDevices: "No other devices are signed in.",
    deleteTitle: "Delete account",
    deleteSubtitle: "Erase your account and everything stored in HomeStock.",
    deleteWarningTitle: "This cannot be undone",
    deleteWarning:
      "Your account, items, purchases, history, shopping list, and photos will be permanently erased, and HomeStock will go back to its first-time setup.",
    exportFirst: "Want to keep a copy? Download your items first.",
    downloadList: "Download list",
    deleteOpen: "Delete my account",
    deleteConfirmLabel: (username: string) => `Type ${username} to confirm`,
    deletePassword: "Your password",
    deleteButton: "Delete everything"
  },
  csv: {
    filename: "homestock-inventory.csv",
    header: ["Item", "Category", "Current stock", "Keep on hand", "Restock at", "Unit", "Status"]
  },
  /**
   * Translations for English text that is produced outside the UI layer: action error messages,
   * stored movement reasons, and the default groups and storage spots seeded on first run.
   * English needs no entries; unknown text is shown as-is.
   */
  text: {} as Record<string, string>
};

export type Dictionary = typeof en;

const ptBR: Dictionary = {
  meta: {
    description: "Controle de estoque da casa"
  },
  offline: {
    title: "Você está offline",
    banner: "Mostrando páginas salvas. As alterações ficam desativadas até você se reconectar.",
    pageTitle: "Esta página ainda não foi salva",
    pageMessage: "Você está offline e esta página ainda não foi aberta neste aparelho. Reconecte para abri-la ou volte para uma página que você já viu.",
    retry: "Tentar de novo",
    openHome: "Abrir Início"
  },
  nav: {
    home: "Início",
    inventory: "Estoque",
    list: "Lista",
    history: "Histórico",
    settings: "Ajustes",
    homeSupplies: "Itens da casa",
    signOut: "Sair"
  },
  common: {
    back: "Voltar",
    save: "Salvar",
    archive: "Arquivar",
    restore: "Restaurar",
    archived: "Arquivado",
    notes: "Observações",
    note: "Observação",
    optional: "Opcional",
    item: "Item",
    category: "Categoria",
    unit: "Unidade",
    location: "Local",
    quantity: "Quantidade",
    keepOnHand: "Manter em casa",
    restockAt: "Repor quando chegar a",
    inStock: "Em estoque",
    notSet: "Não definido",
    noUsualSpot: "Sem local habitual",
    addItem: "Adicionar item",
    addPurchase: "Adicionar compra",
    buy: (quantity: number) => `Comprar ${quantity}`
  },
  status: {
    adequate: "Suficiente",
    below_target: "Repor em breve",
    low: "Estoque baixo",
    out_of_stock: "Em falta",
    not_configured: "Sem lembrete"
  },
  units: {
    unit: "Unidade",
    package: "Pacote",
    box: "Caixa",
    bottle: "Garrafa",
    container: "Pote",
    can: "Lata",
    kg: "Quilograma",
    g: "Grama",
    l: "Litro",
    ml: "Mililitro",
    roll: "Rolo",
    pair: "Par",
    other: "Outro"
  },
  unitShort: {
    unit: "un.",
    package: "pct.",
    box: "cx.",
    bottle: "garrafa",
    container: "pote",
    can: "lata",
    l: "L",
    roll: "rolo",
    pair: "par",
    other: "outro"
  },
  movements: {
    initial_stock: "Item adicionado",
    quick_add: "Estoque adicionado",
    quick_consume: "Item usado",
    purchase: "Compra adicionada",
    shopping_confirmed: "Comprado da lista",
    correction: "Quantidade corrigida",
    finished: "Acabou",
    discarded: "Jogado fora",
    expired: "Vencido",
    transfer: "Movido",
    transfer_out: "Saída por mudança de local",
    transfer_in: "Entrada por mudança de local",
    reversal: "Desfeito",
    fallback: "Estoque atualizado"
  },
  auth: {
    username: "Usuário",
    password: "Senha",
    loginEyebrow: "Boas-vindas de volta",
    loginTitle: "Entrar no HomeStock",
    loginSubtitle: "Informe seu usuário e senha.",
    signIn: "Entrar",
    setupEyebrow: "Boas-vindas",
    setupTitle: "Crie sua conta",
    setupSubtitle: "O controle da sua casa começa aqui.",
    displayName: "Nome de exibição",
    displayNamePlaceholder: "Responsável pela casa",
    createAccount: "Criar conta"
  },
  dashboard: {
    title: "Início",
    shoppingList: "Lista de compras",
    statItems: "Itens",
    statInStock: "Em estoque",
    statRestockSoon: "Repor em breve",
    statOutOfStock: "Em falta",
    restockSoon: "Repor em breve",
    restockSoonSubtitle: "Itens que estão acabando.",
    noLowStock: "Nenhum item com estoque baixo por enquanto.",
    recentChanges: "Alterações recentes",
    noRecentChanges: "As alterações aparecem aqui depois que você atualizar o estoque."
  },
  inventory: {
    title: "Estoque",
    archivedTitle: "Itens arquivados",
    itemCount: (count: number) => `${count} ${count === 1 ? "item" : "itens"} na sua casa.`,
    archivedCount: (count: number) => `${count} ${count === 1 ? "item arquivado" : "itens arquivados"}.`,
    showActive: "Mostrar itens ativos",
    showArchived: "Mostrar itens arquivados",
    activeItems: "Itens ativos",
    archived: "Arquivados",
    searchPlaceholder: "Buscar itens...",
    categoryFilter: "Filtro de categoria",
    food: "Alimentos",
    cleaning: "Limpeza",
    filter: "Filtrar",
    showAllCategories: "Mostrar todas as categorias",
    all: "Todos",
    noArchived: "Nenhum item arquivado.",
    emptyState: "Adicione seu primeiro item para começar a contar.",
    viewActive: "Ver itens ativos",
    currentStock: "Estoque atual",
    notSet: "não definido",
    decrease: (name: string) => `Diminuir ${name}`,
    increase: (name: string) => `Aumentar ${name}`,
    details: "Detalhes"
  },
  addPage: {
    title: "Adicionar ao estoque",
    purchaseSubtitle: "Adicione ao estoque o que você comprou.",
    itemSubtitle: "Cadastre algo novo que você mantém em casa.",
    modeLabel: "Tipo de adição",
    firstItemFirst: "Adicione seu primeiro item antes de registrar uma compra."
  },
  itemForm: {
    subtitle: "Comece pelo básico. Você pode adicionar mais detalhes depois.",
    namePlaceholder: "Leite, arroz, detergente",
    brand: "Marca",
    nameOnPackage: "Nome na embalagem",
    nameOnPackagePlaceholder: "Igual ao nome do item",
    initialQuantity: "Quantidade inicial",
    image: "Imagem",
    choosePhoto: "Escolher foto",
    packageSize: "Tamanho da embalagem",
    packageSizePlaceholder: "1, 500, 3",
    packageUnit: "Unidade da embalagem",
    packageUnitPlaceholder: "L, ml, kg",
    saveItem: "Salvar item"
  },
  purchaseForm: {
    subtitle: "Adicione ao estoque o que você comprou.",
    usualSpot: "Local habitual",
    purchaseDate: "Data da compra",
    expirationDate: "Data de validade",
    unitPrice: "Preço unitário",
    brandOrVersion: "Marca ou versão",
    usualOption: (label: string) => `${label} (habitual)`,
    newBrandOrVersion: "Nova marca ou versão...",
    newHint: "Descreva o que você comprou. Fica salvo neste item.",
    makeUsual: "Tornar esta a escolha habitual"
  },
  shoppingForm: {
    title: "Adicionar à lista",
    subtitle: "Adicione um item cadastrado ou uma anotação rápida.",
    savedItem: "Item cadastrado",
    noSavedItem: "Nenhum item cadastrado",
    notePlaceholder: "ex.: vinagre para limpeza",
    submit: "Adicionar à lista"
  },
  itemDetail: {
    subtitle: "Estoque, produtos cadastrados e detalhes do item.",
    saved: "Detalhes do item salvos.",
    restored: "Item restaurado para o estoque ativo.",
    noNotes: "Nenhuma observação para este item.",
    savedProducts: "Marcas e tamanhos",
    savedProductsSubtitle: "Marcas, sabores e tamanhos de embalagem contados neste item.",
    usuallyBuy: "Compra habitual",
    packageNotSet: "Embalagem não informada",
    nextExpiration: (date: string) => `Próximo vencimento: ${date}`,
    quantityInStock: (quantity: number) => `${quantity} em estoque`,
    noProducts: "Nenhuma marca ou tamanho ativo ainda.",
    restoreTitle: "Restaurar item",
    restoreSubtitle: "Traga este item de volta ao estoque sem alterar a quantidade ou o histórico.",
    detailsTitle: "Detalhes do item",
    detailsSubtitle: "Atualize como este item é organizado e quando ele deve ser reposto.",
    usualSpot: "Local habitual",
    replaceImage: "Trocar imagem",
    chooseNewPhoto: "Escolher nova foto",
    removeImage: "Remover a imagem atual do item",
    saveChanges: "Salvar alterações",
    archiveTitle: "Arquivar item",
    archiveSubtitle: "Oculta o item do estoque ativo, mantendo os registros e o histórico."
  },
  variants: {
    added: "Marca ou versão adicionada.",
    updated: "Marca ou versão salva.",
    preferred: "Escolha habitual atualizada.",
    archived: "Marca ou versão arquivada. O histórico foi mantido.",
    restored: "Marca ou versão restaurada.",
    addTitle: "Adicionar marca ou tamanho",
    addSubtitle: "Adicione outra marca, sabor ou tamanho de embalagem que você compra.",
    brand: "Marca",
    nameOnPackage: "Nome na embalagem",
    namePlaceholder: "Igual ao nome do item",
    versionName: "Sabor, aroma ou versão",
    versionPlaceholder: "Integral, lavanda, sensível",
    barcode: "Código de barras",
    barcodePlaceholder: "Opcional, digitado à mão",
    photo: "Foto",
    choosePhoto: "Escolher foto",
    chooseNewPhoto: "Escolher nova foto",
    removePhoto: "Remover a foto atual",
    makeUsual: "Tornar esta a escolha habitual",
    setUsual: "Definir como habitual",
    edit: "Editar",
    editLabel: (name: string) => `Editar ${name}`,
    barcodeLine: (barcode: string) => `Código de barras: ${barcode}`,
    archiveHelp: "Arquive quando o estoque acabar. O histórico continua.",
    archivedTitle: "Marcas e tamanhos arquivados",
    archivedSubtitle: "Mantidos no histórico. Restaure um para voltar a usá-lo.",
    add: "Adicionar",
    save: "Salvar"
  },
  history: {
    title: "Histórico",
    empty: "Nenhuma atividade ainda.",
    to: "para",
    by: (name: string) => `por ${name}`,
    undo: "Desfazer",
    undoLabel: (what: string) => `Desfazer: ${what}`,
    undoHelp: "Adiciona um novo registro que cancela este. Nada é apagado.",
    undoneChip: "Desfeito",
    undoes: (what: string) => `Cancela: ${what}`,
    moveLine: (quantity: number, from: string, to: string) => `${quantity} de ${from} para ${to}`,
    totalUnchanged: "Total do item inalterado",
    notice: { undone: "Alteração desfeita." },
    notSet: "não definido",
    changed: (field: string, from: string, to: string) => `${field}: ${from} → ${to}`,
    photoAdded: "Foto adicionada",
    photoRemoved: "Foto removida",
    photoChanged: "Foto alterada",
    automatic: "Alterado automaticamente",
    events: {
      item_updated: "Detalhes do item alterados",
      item_archived: "Item arquivado",
      item_restored: "Item restaurado",
      variant_created: "Marca ou tamanho adicionado",
      variant_updated: "Marca ou tamanho alterado",
      variant_archived: "Marca ou tamanho arquivado",
      variant_restored: "Marca ou tamanho restaurado",
      variant_preferred: "Compra habitual alterada",
      batch_updated: "Detalhes do estoque alterados",
      fallback: "Detalhes alterados"
    },
    fields: {
      name: "Nome",
      category: "Grupo",
      unit: "Unidade",
      target: "Manter em casa",
      minimum: "Repor quando chegar a",
      usualSpot: "Local habitual",
      notes: "Observações",
      brand: "Marca",
      version: "Sabor, aroma ou versão",
      packageSize: "Tamanho da embalagem",
      packageUnit: "Unidade da embalagem",
      barcode: "Código de barras",
      purchaseDate: "Data da compra",
      expirationDate: "Data de validade",
      unitPrice: "Preço de cada"
    }
  },
  batches: {
    title: "O que você tem",
    subtitle: "Cada compra ou contagem deste item, onde está e quando vence.",
    empty: "Nada em estoque no momento.",
    showFinished: (count: number) => `Mostrar acabados (${count})`,
    hideFinished: "Ocultar acabados",
    finishedChip: "Acabou",
    archivedChip: "Marca arquivada",
    noSpot: "Sem local de armazenamento",
    bought: (date: string) => `Comprado em ${date}`,
    expires: (date: string) => `Vence em ${date}`,
    price: (price: string) => `${price} cada`,
    change: "Alterar",
    changeLabel: (name: string) => `Alterar ${name}`,
    archivedNote: "Restaure esta marca ou tamanho para alterar o estoque.",
    itemArchivedNote: "Restaure este item para alterar o estoque.",
    setAmountTitle: "Definir quantidade exata",
    amountNow: "Quantidade agora",
    reason: "Por que está alterando?",
    reasonPlaceholder: "Contei de novo na prateleira",
    saveAmount: "Salvar quantidade",
    finishTitle: "Marcar como acabou",
    finishHelp: "Usa tudo o que restou aqui.",
    finish: "Marcar como acabou",
    disposeTitle: "Jogado fora ou vencido",
    disposeKind: "O que aconteceu",
    thrownAway: "Jogado fora",
    expiredOption: "Vencido",
    howMany: "Quantos",
    noteOptional: "Observação (opcional)",
    disposeSubmit: "Registrar",
    moveTitle: "Mover para outro local",
    moveTo: "Mover para",
    chooseSpot: "Escolha um local",
    move: "Mover",
    noOtherSpot: "Adicione outro local de armazenamento em Ajustes para mover o estoque.",
    editTitle: "Editar detalhes",
    saveDetails: "Salvar detalhes",
    detailsHelp: "A quantidade e o local mudam pelas ações acima.",
    recentTitle: "Alterações recentes",
    recentSubtitle: "As últimas alterações deste item. Desfazer adiciona um registro que cancela a alteração.",
    viewHistory: "Ver todo o histórico",
    notices: {
      amountSet: "Quantidade salva.",
      finished: "Marcado como acabou.",
      discarded: "Registrado como jogado fora.",
      expired: "Registrado como vencido.",
      moved: "Estoque movido.",
      detailsSaved: "Detalhes salvos.",
      undone: "Alteração desfeita."
    }
  },
  expiration: {
    expired: "Vencido",
    expiringSoon: "Vence em breve",
    expiresToday: "Vence hoje",
    expiresTomorrow: "Vence amanhã",
    expiresInDays: (days: number) => `Vence em ${days} ${days === 1 ? "dia" : "dias"}`,
    expiredOn: (date: string) => `Venceu em ${date}`,
    expiredYesterday: "Venceu ontem",
    expiredDaysAgo: (days: number) => `Venceu há ${days} ${days === 1 ? "dia" : "dias"}`,
    useFirst: "Use este primeiro",
    useFirstHelp: "É o próximo a vencer.",
    expiredHelp: "Confira antes de usar. Se for jogar fora, registre em Alterar.",
    quantityExpired: (quantity: string) => `Vencido: ${quantity}`,
    quantityExpiringSoon: (quantity: string) => `Vence em breve: ${quantity}`,
    sectionTitle: "Usar em breve",
    sectionSubtitle: (days: number) =>
      `Vencidos ou vencendo ${days === 1 ? "no próximo dia" : `nos próximos ${days} dias`}.`,
    expiredGroup: (count: number) => `Vencidos (${count})`,
    expiringSoonGroup: (count: number) => `Vence em breve (${count})`,
    showMore: (count: number) => `Mostrar mais ${count}`,
    empty: "Nada está perto da data de validade."
  },
  shopping: {
    title: "Lista de compras",
    openList: "Lista em aberto",
    itemCount: (count: number) => `${count} ${count === 1 ? "item" : "itens"} para comprar.`,
    addedByYou: "Adicionado por você",
    youHave: (quantity: number) => `você tem ${quantity}`,
    keep: (quantity: number) => ` / manter ${quantity}`,
    purchased: "Comprado",
    hide: "Ocultar",
    usuallyBuy: (product: string) => `Compra habitual: ${product}`,
    empty: "Sua lista de compras está vazia.",
    copyAsText: "Copiar como texto",
    // Lista de compras (WP5)
    suggested: "Sugerido",
    reasonLow: "Adicionado porque o estoque está baixo",
    amountChanged: (suggested: number) => `Você alterou a quantidade (sugerido ${suggested})`,
    bought: "Comprei",
    done: "Pronto",
    edit: "Editar",
    remove: "Remover da lista",
    changeAmount: "Alterar quantidade",
    amountToBuy: "Quantidade a comprar",
    amountHelp: (suggested: number) => `Sugerido: ${suggested}. Escolha a mesma quantidade para voltar à sugestão.`,
    detailsSummary: "Marca, local, datas e preço",
    boughtQuantity: "Quantos você comprou?",
    editSummary: "Editar",
    editItemLabel: (name: string) => `Editar ${name}`,
    noteOrName: "Nome ou observação",
    hiddenTitle: "Sugestões ocultas",
    hiddenSubtitle: (count: number) => `${count} ${count === 1 ? "sugestão oculta" : "sugestões ocultas"}. Traga uma de volta para vê-la na lista.`,
    restore: "Restaurar",
    boughtTitle: "Comprados recentemente",
    boughtSubtitle: (days: number) => `Comprados nos últimos ${days} dias. Coloque um de volta se precisar de novo.`,
    putBack: "Voltar para a lista",
    boughtQuantityLine: (quantity: number) => `${quantity} comprado${quantity === 1 ? "" : "s"}`,
    stockStays: "O estoque que você adicionou continua. Se foi um engano, desfaça pelo Histórico.",
    filterLabel: "Filtrar por grupo",
    all: "Todos",
    otherGroup: "Outros",
    groupByGroup: "Mostrar por grupo",
    oneList: "Mostrar lista única",
    emptyFiltered: "Nada para comprar neste grupo.",
    shareTitle: "Compartilhar ou imprimir",
    downloadText: "Arquivo de texto",
    downloadCsv: "Arquivo CSV",
    printView: "Imprimir lista",
    printTitle: "Imprimir lista de compras",
    printNow: "Imprimir",
    backToList: "Voltar para a lista",
    textFilename: "homestock-lista-de-compras.txt",
    csvFilename: "homestock-lista-de-compras.csv",
    csvHeader: ["Item", "Grupo", "Quantidade a comprar", "Em estoque", "Manter em casa", "Compra habitual", "Observações"]
  },
  settings: {
    title: "Ajustes",
    account: "Conta",
    usernameLine: (username: string) => `Usuário: ${username}`,
    appearance: "Aparência",
    appearanceSubtitle: "Escolha o visual que preferir.",
    themePreference: "Preferência de tema",
    themeSystem: "Sistema",
    themeLight: "Claro",
    themeDark: "Escuro",
    language: "Idioma",
    languageSubtitle: "Escolha o idioma usado neste dispositivo.",
    languageApply: "Aplicar",
    householdSetup: "Organização da casa",
    groupsTitle: "Grupos da casa",
    groupsCardSubtitle: "Alimentos, limpeza e outros grupos usados ao adicionar itens.",
    spotsTitle: "Locais de armazenamento",
    spotsCardSubtitle: "Lugares habituais como despensa, geladeira e lavanderia.",
    activeCount: (count: number) => `${count} ${count === 1 ? "ativo" : "ativos"}`,
    dataExport: "Exportar dados",
    dataExportSubtitle: "Baixe uma planilha com seus itens.",
    downloadList: "Baixar lista"
  },
  groups: {
    pageSubtitle: "Organize as opções usadas ao adicionar itens.",
    addTitle: "Adicionar grupos",
    addSubtitle: "Crie grupos amplos e, depois, subgrupos dentro deles.",
    newGroup: "Novo grupo",
    newGroupPlaceholder: "Pets, bebê, jardim",
    addGroup: "Adicionar grupo",
    newSmallerGroup: "Novo subgrupo",
    newSmallerGroupPlaceholder: "Lanches, limpeza de piso",
    inside: "Dentro de",
    addSmallerGroup: "Adicionar subgrupo",
    currentTitle: "Grupos atuais",
    currentSubtitle: "Renomeie grupos ou mova subgrupos entre os grupos principais.",
    group: "Grupo",
    smallerGroup: "Subgrupo",
    topLevel: "Grupo principal",
    putAway: "Guardados"
  },
  spots: {
    pageSubtitle: "Gerencie os lugares habituais usados em compras e itens.",
    addTitle: "Adicionar locais",
    addSubtitle: "Deixe os lugares habituais fáceis de escolher ao registrar compras.",
    newSpot: "Novo local",
    newSpotPlaceholder: "Freezer, prateleira da garagem",
    addSpot: "Adicionar local",
    currentTitle: "Locais atuais",
    currentSubtitle: "Renomeie lugares ou guarde os que você não usa mais.",
    spot: "Local",
    putAway: "Guardados"
  },
  account: {
    title: "Conta e segurança",
    pageSubtitle: "Sua senha, os dispositivos conectados e a conta.",
    cardSubtitle: "Senha, dispositivos conectados e exclusão da conta.",
    errors: {
      usernameTooShort: "Use pelo menos 3 caracteres no usuário.",
      passwordTooShort: "Use pelo menos 8 caracteres na senha.",
      passwordTooLong: "A senha é muito longa. Use 200 caracteres ou menos.",
      passwordMismatch: "A nova senha e a confirmação não são iguais.",
      invalidCredentials: "Usuário ou senha inválidos.",
      currentPasswordWrong: "A senha atual não está correta.",
      tooManyAttempts: "Muitas tentativas. Aguarde cerca de 15 minutos e tente de novo.",
      confirmationMismatch: "A confirmação não é igual ao seu usuário.",
      sessionNotFound: "Este dispositivo já não está conectado.",
      accountExists: "Já existe uma conta. Entre com ela."
    } as Record<string, string>,
    saved: {
      password: "Senha alterada. Seus outros dispositivos foram desconectados.",
      sessionRevoked: "Dispositivo desconectado.",
      otherSessionsRevoked: "Outros dispositivos desconectados."
    } as Record<string, string>,
    passwordTitle: "Alterar senha",
    passwordSubtitle: "Escolha uma nova senha. Os outros dispositivos serão desconectados.",
    currentPassword: "Senha atual",
    newPassword: "Nova senha",
    newPasswordHint: "Pelo menos 8 caracteres.",
    confirmPassword: "Repita a nova senha",
    savePassword: "Alterar senha",
    devicesTitle: "Dispositivos conectados",
    devicesSubtitle: "Dispositivos que estão conectados à sua conta agora.",
    thisDevice: "Este dispositivo",
    unknownDevice: "Dispositivo desconhecido",
    deviceName: (browser: string | null, os: string | null) =>
      browser && os ? `${browser} em ${os}` : browser ?? os ?? "Dispositivo desconhecido",
    signedInOn: (date: string) => `Conectado em ${date}`,
    lastActive: (date: string) => `Último uso em ${date}`,
    signOutDevice: "Desconectar",
    signOutOthers: "Desconectar outros dispositivos",
    noOtherDevices: "Nenhum outro dispositivo está conectado.",
    deleteTitle: "Excluir conta",
    deleteSubtitle: "Apague sua conta e tudo o que está guardado no HomeStock.",
    deleteWarningTitle: "Isso não pode ser desfeito",
    deleteWarning:
      "Sua conta, itens, compras, histórico, lista de compras e fotos serão apagados para sempre, e o HomeStock voltará à configuração inicial.",
    exportFirst: "Quer guardar uma cópia? Baixe seus itens antes.",
    downloadList: "Baixar lista",
    deleteOpen: "Excluir minha conta",
    deleteConfirmLabel: (username: string) => `Digite ${username} para confirmar`,
    deletePassword: "Sua senha",
    deleteButton: "Apagar tudo"
  },
  csv: {
    filename: "homestock-estoque.csv",
    header: ["Item", "Categoria", "Estoque atual", "Manter em casa", "Repor quando chegar a", "Unidade", "Situação"]
  },
  text: {
    // Default groups and storage spots created on first run.
    Food: "Alimentos",
    Cleaning: "Limpeza",
    Beverages: "Bebidas",
    Dairy: "Laticínios",
    "Pantry Staples": "Itens de despensa",
    Laundry: "Lavanderia",
    "Kitchen Cleaning": "Limpeza da cozinha",
    "Bathroom Cleaning": "Limpeza do banheiro",
    Pantry: "Despensa",
    Refrigerator: "Geladeira",
    "Laundry Room": "Lavanderia",
    "Bathroom Cabinet": "Armário do banheiro",
    "Dry food and household supplies": "Alimentos secos e itens da casa",
    "Cold food storage": "Alimentos refrigerados",
    "Cleaning and laundry products": "Produtos de limpeza e lavanderia",
    "Bathroom cleaning products": "Produtos de limpeza do banheiro",

    // Stored movement reasons.
    "Starting amount": "Quantidade inicial",
    "Added by hand": "Adicionado manualmente",
    "Used at home": "Usado em casa",
    Purchase: "Compra",
    "Marked as bought": "Marcado como comprado",

    // Action and validation messages.
    "Unsupported image format.": "Formato de imagem não suportado.",
    "Image must be 5 MB or smaller.": "A imagem deve ter no máximo 5 MB.",
    "The image could not be saved.": "Não foi possível salvar a imagem.",
    "Stock adjustment must be a non-zero number.": "O ajuste de estoque deve ser um número diferente de zero.",
    "Item not found.": "Item não encontrado.",
    "Item has no active brand or version.": "Este item não tem nenhuma marca ou versão ativa.",
    "Choose an active brand or version for this item.": "Escolha uma marca ou versão ativa para este item.",
    "Restore this item before changing its brands and sizes.": "Restaure este item antes de alterar as marcas e os tamanhos.",
    "Add a brand, name, version, or size.": "Informe uma marca, nome, versão ou tamanho.",
    "Names and sizes must be 120 characters or fewer.": "Nomes e tamanhos devem ter no máximo 120 caracteres.",
    "Barcode must be 64 characters or fewer.": "O código de barras deve ter no máximo 64 caracteres.",
    "Notes must be 1000 characters or fewer.": "As observações devem ter no máximo 1000 caracteres.",
    "Brand or version not found.": "Marca ou versão não encontrada.",
    "Restore this brand or version before editing it.": "Restaure esta marca ou versão antes de editá-la.",
    "Restore this brand or version before making it the usual choice.":
      "Restaure esta marca ou versão antes de torná-la a escolha habitual.",
    "Use up the stock of this brand or version before archiving it.":
      "Use todo o estoque desta marca ou versão antes de arquivá-la.",
    "Keep at least one active brand or version for this item.": "Mantenha pelo menos uma marca ou versão ativa neste item.",
    "Stock cannot go below zero.": "O estoque não pode ficar abaixo de zero.",
    "Available batch stock is inconsistent with the item total.": "O estoque disponível não confere com o total do item.",
    "Purchase quantity must be greater than zero.": "A quantidade comprada deve ser maior que zero.",
    "Shopping list item is no longer open.": "Este item da lista de compras não está mais em aberto.",
    "Shopping suggestion is no longer current.": "Esta sugestão de compra não está mais atualizada.",
    "Choose an active household group.": "Escolha um grupo da casa ativo.",
    "Choose an active storage spot.": "Escolha um local de armazenamento ativo.",
    "Add an item name.": "Informe o nome do item.",
    "Choose a household group.": "Escolha um grupo da casa.",
    "Choose a valid unit.": "Escolha uma unidade válida.",
    "Keep on hand must be zero or more.": "\"Manter em casa\" deve ser zero ou mais.",
    "Restock at must be zero or more.": "\"Repor quando chegar a\" deve ser zero ou mais.",
    "Restock at cannot be greater than keep on hand.": "\"Repor quando chegar a\" não pode ser maior que \"Manter em casa\".",
    "Restore this item before editing it.": "Restaure este item antes de editá-lo.",
    "Use at least 3 characters for the username and 8 for the password.":
      "Use pelo menos 3 caracteres no usuário e 8 na senha.",
    "Invalid username or password.": "Usuário ou senha inválidos.",
    "Add an item name and category.": "Informe o nome e a categoria do item.",
    "Choose an item and enter how many you bought.": "Escolha um item e informe quantos você comprou.",
    "Choose an item or write a note.": "Escolha um item ou escreva uma observação.",
    "Add a category name.": "Informe o nome do grupo.",
    "Choose an active group for this smaller group.": "Escolha um grupo ativo para este subgrupo.",
    "Choose a top-level group for this smaller group.": "Escolha um grupo principal para este subgrupo.",
    "Choose a category and add a name.": "Escolha um grupo e informe um nome.",
    "A category cannot be its own subcategory.": "Um grupo não pode ser subgrupo de si mesmo.",
    "Choose a category to update.": "Escolha um grupo para atualizar.",
    "Choose a category to archive.": "Escolha um grupo para arquivar.",
    "Move or archive items in this category first.": "Mova ou arquive os itens deste grupo primeiro.",
    "Archive this category's subcategories first.": "Arquive os subgrupos deste grupo primeiro.",
    "Choose a category to restore.": "Escolha um grupo para restaurar.",
    "Add a location name.": "Informe o nome do local.",
    "Choose a location and add a name.": "Escolha um local e informe um nome.",
    "Choose a location to archive.": "Escolha um local para arquivar.",
    "Move or archive items using this location first.": "Mova ou arquive os itens que usam este local primeiro.",
    "Move or use stock stored in this location first.": "Mova ou use o estoque guardado neste local primeiro.",
    "Choose a location to restore.": "Escolha um local para restaurar.",
    "Stock not found.": "Estoque não encontrado.",
    "Restore this item before changing its stock.": "Restaure este item antes de alterar o estoque.",
    "Restore this brand or version before changing its stock.": "Restaure esta marca ou versão antes de alterar o estoque.",
    "Enter a number for the amount.": "Informe um número para a quantidade.",
    "The amount must be zero or more.": "A quantidade deve ser zero ou mais.",
    "The amount must be greater than zero.": "A quantidade deve ser maior que zero.",
    "Use at most 3 decimal places.": "Use no máximo 3 casas decimais.",
    "Add a reason for this change.": "Informe o motivo desta alteração.",
    "Reasons must be 200 characters or fewer.": "Os motivos devem ter no máximo 200 caracteres.",
    "The amount is already that number.": "A quantidade já é esse número.",
    "There is nothing left to finish here.": "Não resta nada para finalizar aqui.",
    "Choose thrown away or expired.": "Escolha jogado fora ou vencido.",
    "The amount is more than what is in stock here.": "A quantidade é maior do que há em estoque aqui.",
    "Choose a different storage spot.": "Escolha um local de armazenamento diferente.",
    "Enter a valid purchase date.": "Informe uma data de compra válida.",
    "Enter a valid expiration date.": "Informe uma data de validade válida.",
    "The expiration date cannot be before the purchase date.": "A data de validade não pode ser anterior à data da compra.",
    "Price must be zero or more.": "O preço deve ser zero ou mais.",
    "An undone change cannot be undone again. Record the change again instead.":
      "Uma alteração desfeita não pode ser desfeita de novo. Registre a alteração novamente.",
    "This change was already undone.": "Esta alteração já foi desfeita.",
    "This change cannot be undone.": "Esta alteração não pode ser desfeita.",
    "Some of this stock was already used or moved, so this change cannot be undone.":
      "Parte deste estoque já foi usada ou movida, então esta alteração não pode ser desfeita.",
    "This change is part of a group, so it has to be undone together.":
      "Esta alteração faz parte de um grupo, então precisa ser desfeita junto com as outras.",
    "Change not found.": "Alteração não encontrada.",

    // Shopping list messages.
    "Quantity must be greater than zero.": "A quantidade deve ser maior que zero.",
    "Notes must be 500 characters or fewer.": "As observações devem ter no máximo 500 caracteres.",
    "Shopping list item not found.": "Item da lista de compras não encontrado.",
    "Saved items are marked as bought with their details.": "Itens cadastrados são marcados como comprados junto com os detalhes.",
    "Shopping list item is not marked as bought.": "Este item da lista de compras não está marcado como comprado.",
    "Unit price must be zero or more.": "O preço unitário deve ser zero ou mais."
  }
};

const dictionaries: Record<Locale, Dictionary> = {
  en,
  "pt-BR": ptBR
};

export const localeNames: Record<Locale, string> = {
  en: "English",
  "pt-BR": "Português (Brasil)"
};

export function getDictionary(locale: Locale) {
  return dictionaries[locale];
}

/** Display helpers bound to one locale. Translate stored values here, at the display boundary. */
export function createTranslator(locale: Locale) {
  const t = getDictionary(locale);

  /** Translates English text produced outside the UI (errors, reasons, seeded names). */
  function text(value: string) {
    return t.text[value] ?? value;
  }

  function optionalText(value: string | null | undefined) {
    return value ? text(value) : value ?? null;
  }

  /** Translates a comma-joined list of names, as returned by GROUP_CONCAT. */
  function textList(value: string | null | undefined) {
    if (!value) return value ?? null;
    return value
      .split(",")
      .map((part) => text(part.trim()))
      .join(", ");
  }

  function unitLabel(unit: string) {
    return t.units[unit] ?? unit;
  }

  function unitShort(unit: string) {
    return t.unitShort[unit] ?? unit;
  }

  function movementLabel(type: string) {
    return t.movements[type] ?? t.movements.fallback;
  }

  function dateTime(value: string | Date) {
    return new Date(value).toLocaleString(locale);
  }

  function date(value: string) {
    // Stored dates are plain YYYY-MM-DD values; format them without shifting time zones.
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) return value;
    const [, year, month, day] = match;
    return new Date(Date.UTC(Number(year), Number(month) - 1, Number(day))).toLocaleDateString(locale, { timeZone: "UTC" });
  }

  return { locale, t, text, optionalText, textList, unitLabel, unitShort, movementLabel, dateTime, date };
}

export type Translator = ReturnType<typeof createTranslator>;
