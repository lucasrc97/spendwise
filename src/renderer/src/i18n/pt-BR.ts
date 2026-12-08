import type { FlowType } from '@shared/types'
import type { Messages } from './en'

const flowName = (flow: FlowType) => (flow === 'out' ? 'Saídas' : 'Entradas')
const flowNone = (flow: FlowType) => (flow === 'out' ? 'Nenhuma saída' : 'Nenhuma entrada')

/** Brazilian Portuguese UI text. */
export const ptBR: Messages = {
  common: {
    cancel: 'Cancelar',
    save: 'Salvar',
    delete: 'Excluir',
    edit: 'Editar',
    name: 'Nome',
    total: 'Total',
    actions: 'Ações',
    category: 'Categoria',
    amount: 'Valor',
    enterName: 'Digite um nome.',
    unknownCategory: 'Categoria desconhecida',
    income: 'Entradas',
    expenses: 'Saídas',
  },
  categoryNames: {
    food: 'Alimentação',
    bills: 'Contas',
    expenses: 'Despesas',
    transport: 'Transporte',
    leisure: 'Lazer',
    salary: 'Salário',
    other: 'Outros',
  },
  colorNames: ['Azul', 'Laranja', 'Ciano', 'Amarelo', 'Magenta', 'Verde', 'Violeta', 'Vermelho'],

  app: {
    loading: 'Carregando seus dados…',
    loadErrorTitle: 'Não foi possível carregar seus dados',
    loadErrorText: 'O arquivo de dados não pôde ser lido. Nada foi alterado.',
    tryAgain: 'Tentar de novo',
    mainNav: 'Principal',
    wallets: 'Carteiras',
    noWallets: 'Nenhuma carteira ainda.',
    addWallet: 'Adicionar carteira',
    newWallet: 'Nova carteira',
    settings: 'Configurações',
    saving: 'Salvando…',
    saved: 'Todas as alterações foram salvas',
    saveError: 'Não foi possível salvar suas alterações.',
    retrySave: 'Tentar salvar de novo',
    recoveredBefore:
      'Seu arquivo de dados não pôde ser lido, então o SpendWise começou vazio. O arquivo antigo foi mantido como ',
    recoveredAfter: ' na pasta de dados do app.',
    dismiss: 'Fechar aviso',
    welcomeTitle: 'Boas-vindas ao SpendWise',
    welcomeText:
      'Crie uma carteira, adicione um período com as datas de abertura e fechamento e registre entradas e saídas por categoria.',
    createFirstWallet: 'Criar sua primeira carteira',
  },

  walletForm: {
    enterName: 'Digite um nome para a carteira.',
  },

  wallet: {
    rename: 'Renomear',
    renameTitle: 'Renomear carteira',
    deleteWallet: 'Excluir carteira',
    deleteWalletTitle: 'Excluir carteira?',
    deleteWalletMessage: (name: string) =>
      `"${name}" e todos os seus períodos e movimentações serão excluídos. Isso não pode ser desfeito.`,
    noPeriodsTitle: 'Nenhum período ainda',
    noPeriodsText:
      'Um período tem uma data de abertura e uma de fechamento, por exemplo um mês. As movimentações com data dentro dele são somadas até o fechamento.',
    addPeriod: 'Adicionar período',
    view: 'Visualização',
    viewPeriod: 'Período',
    viewCompare: 'Comparar períodos',
    chartShows: 'O gráfico mostra',
    period: 'Período',
    editPeriod: 'Editar período',
    deletePeriod: 'Excluir período',
    newPeriod: 'Novo período',
    opensCloses: (start: string, end: string) => `Abre em ${start} · fecha em ${end}`,
    currentPeriod: ' · período atual',
    orphans: (n: number) =>
      n === 1
        ? '1 movimentação desta carteira tem data fora de todos os períodos.'
        : `${n} movimentações desta carteira têm data fora de todos os períodos.`,
    periodTotals: 'Totais do período',
    periodResult: 'Resultado do período',
    balanceOn: (date: string) => `Saldo em ${date}`,
    balanceHint: 'Todas as movimentações até a data de fechamento',
    byCategory: (flow: FlowType) => `${flowName(flow)} por categoria`,
    byCategoryOf: (flow: FlowType, period: string) => `${flowName(flow)} por categoria, ${period}`,
    noneInPeriod: (flow: FlowType) => `${flowNone(flow)} neste período ainda.`,
    movements: 'Movimentações',
    addMovement: 'Adicionar movimentação',
    savedOutside: (name: string, date: string) =>
      `"${name}" foi salva em ${date}, fora do período selecionado.`,
    added: (name: string) => `"${name}" adicionada.`,
    addedInstallments: (name: string, n: number) => `"${name}" adicionada em ${n} parcelas.`,
    updated: (name: string) => `"${name}" atualizada.`,
    deleted: (name: string) => `"${name}" excluída.`,
    deletePeriodTitle: 'Excluir período?',
    deletePeriodMessage: (name: string) =>
      `"${name}" será excluído. As movimentações continuam na carteira e aparecem de novo em qualquer período que cubra as datas delas.`,
    deleteTxTitle: 'Excluir movimentação?',
    deleteTxMessage: (name: string, amount: string) => `"${name}" (${amount}) será excluída.`,
    deleteTx: 'Excluir movimentação',
  },

  periodForm: {
    newTitle: 'Novo período',
    editTitle: 'Editar período',
    opening: 'Data de abertura',
    closing: 'Data de fechamento',
    nameOptional: 'Nome (opcional)',
    nameHint: (label: string) => `Deixe vazio para usar "${label}".`,
    enterOpening: 'Informe a data de abertura.',
    enterClosing: 'Informe a data de fechamento.',
    closingBeforeOpening: 'A data de fechamento deve ser igual ou posterior à de abertura.',
    overlap: (name: string, range: string) =>
      `Estas datas se sobrepõem a "${name}" (${range}). Os períodos de uma carteira não podem se sobrepor.`,
    add: 'Adicionar período',
  },

  txForm: {
    addTitle: 'Adicionar movimentação',
    editTitle: 'Editar movimentação',
    type: 'Tipo',
    expenseOut: 'Saída',
    incomeIn: 'Entrada',
    amountLabel: (symbol: string) => `Valor (${symbol})`,
    amountHint: 'Use . ou , para as casas decimais',
    wholeAmount: (example: string) =>
      `Digite um valor inteiro maior que zero, por exemplo ${example}.`,
    amountError: (example: string) => `Digite um valor maior que zero, por exemplo ${example}.`,
    date: 'Data',
    enterDate: 'Informe uma data.',
    newCategoryOption: '+ Nova categoria…',
    newCategoryName: 'Nome da nova categoria',
    enterNewCategory: 'Digite um nome para a nova categoria.',
    chooseCategory: 'Escolha uma categoria.',
    descriptionOptional: 'Descrição (opcional)',
    add: 'Adicionar movimentação',
    saveForLater: 'Salvar para as próximas vezes',
    saveForLaterHint:
      'Ao digitar este nome numa nova movimentação, o tipo, o valor, as parcelas, a categoria e a descrição são preenchidos.',
    replacesSaved: (name: string) => `Substitui "${name}" salva.`,
    suggestions: 'Movimentações salvas',
    suggestionCount: (n: number) =>
      n === 1
        ? '1 movimentação salva corresponde. Use as setas para escolhê-la.'
        : `${n} movimentações salvas correspondem. Use as setas para escolher uma.`,
    filledFrom: (name: string) => `Preenchido com "${name}" salva.`,
    totalLabel: (symbol: string) => `Valor total (${symbol})`,
    installments: 'Parcelas',
    installmentsHint: 'Use 1 para pagamento à vista.',
    installmentsError: (max: number) => `Digite um número inteiro de 1 a ${max}.`,
    installmentsTooSmall: (n: number) => `O valor é pequeno demais para dividir em ${n} parcelas.`,
    installmentsSplit: (count: number, first: string, rest: string) =>
      first === rest ? `${count} × ${rest}` : `1 × ${first} + ${count - 1} × ${rest}`,
    installmentsDates:
      'Uma movimentação por mês, a partir da data escolhida. Cada uma pode ser editada depois, por exemplo para antecipar.',
    inInstallments: (n: number) => `em ${n}x`,
  },

  txTable: {
    empty: 'Nenhuma movimentação neste período ainda.',
    caption: 'Movimentações deste período, das mais recentes para as mais antigas',
    date: 'Data',
    type: 'Tipo',
    income: 'Entrada',
    expense: 'Saída',
    editLabel: (name: string, date: string) => `Editar ${name}, ${date}`,
    deleteLabel: (name: string, date: string) => `Excluir ${name}, ${date}`,
  },

  chart: {
    share: 'Participação',
  },

  compare: {
    pick: 'Períodos para comparar',
    pickMore: 'Escolha pelo menos dois períodos para comparar.',
    pies: (flow: FlowType) => `${flowName(flow)} por categoria, participação em cada período`,
    none: (flow: FlowType) => flowNone(flow),
    total: (amount: string) => `Total ${amount}`,
    table: (flow: FlowType) => `${flowName(flow)} por categoria e período`,
    noneInPeriods: (flow: FlowType) => `${flowNone(flow)} nestes períodos.`,
    change: 'Variação em relação ao anterior',
    note: 'As pizzas mostram a participação de cada categoria no próprio período; a tabela mostra os valores. “Variação em relação ao anterior” compara os dois últimos períodos selecionados.',
  },

  settings: {
    title: 'Configurações',
    language: 'Idioma',
    restartTitle: 'É preciso reiniciar',
    restartMessage: 'O SpendWise precisa reiniciar para trocar o idioma.',
    ok: 'OK',
    restartError: 'Não foi possível reiniciar. Feche e abra o SpendWise de novo.',
    restartSaveError:
      'Não foi possível salvar o idioma, então o SpendWise não reiniciou. Tente de novo.',
    restarting: 'Reiniciando…',
    appearance: 'Aparência',
    theme: 'Tema',
    themeSystem: 'Sistema',
    themeLight: 'Claro',
    themeDark: 'Escuro',
    backup: 'Backup',
    backupText:
      'Exportar salva todas as carteiras, períodos, movimentações e configurações em um arquivo JSON. Importar substitui tudo pelo conteúdo do arquivo.',
    exportData: 'Exportar dados',
    importData: 'Importar dados',
    exported: 'Dados exportados.',
    exportCancelled: 'Exportação cancelada.',
    exportError: 'Não foi possível exportar os dados.',
    nothingImported:
      'Nada foi importado: nenhum arquivo foi escolhido ou ele não é um backup do SpendWise.',
    readError: 'Não foi possível ler o arquivo.',
    imported: 'Dados importados.',
    replaceTitle: 'Substituir todos os dados?',
    replaceMessage: (wallets: number, movements: number) =>
      `O backup tem ${wallets} ${wallets === 1 ? 'carteira' : 'carteiras'} e ${movements} ${movements === 1 ? 'movimentação' : 'movimentações'}. Tudo o que está no SpendWise agora será substituído.`,
    replaceConfirm: 'Substituir dados',
    currency: 'Moeda',
    example: (amount: string) => `Exemplo: ${amount}`,
    otherCode: 'Outro código…',
    isoCode: 'Código ISO da moeda',
    isoError: 'Digite um código ISO 4217 de três letras, por exemplo BRL, USD ou EUR.',
    apply: 'Aplicar',
    currencyNote:
      'Trocar a moeda muda só a forma como os valores aparecem; eles não são convertidos.',
    categories: 'Categorias',
    newCategory: 'Nova categoria',
    categoryExists: 'Já existe uma categoria com este nome.',
    addCategory: 'Adicionar categoria',
    categoryAdded: (name: string) => `"${name}" adicionada.`,
    noCategories: 'Nenhuma categoria ainda. Adicione uma acima.',
    color: 'Cor',
    colorFor: (name: string) => `Cor de ${name}`,
    usedTitle: 'Usada por movimentações ou movimentações salvas; altere-as primeiro',
    deleteUnavailable: (name: string) =>
      `Excluir ${name} (indisponível: usada por movimentações ou movimentações salvas)`,
    deleteNamed: (name: string) => `Excluir ${name}`,
    categoryNote:
      'Uma categoria usada por movimentações ou movimentações salvas não pode ser excluída.',
    deleteCategoryTitle: 'Excluir categoria?',
    deleteCategoryMessage: (name: string) => `"${name}" será excluída.`,
    deleteCategory: 'Excluir categoria',
    categoryDeleted: (name: string) => `"${name}" excluída.`,
    nameUsed: 'Nome já usado.',
    categoryNameOf: (name: string) => `Nome da categoria ${name}`,
    saved: 'Movimentações salvas',
    savedText:
      'Ao digitar um nome salvo numa nova movimentação, o resto é preenchido. Para salvar, marque "Salvar para as próximas vezes" ao adicionar ou editar uma movimentação. Só o nome é obrigatório: os campos vazios ficam para você preencher.',
    savedEmpty: 'Nenhuma movimentação salva ainda.',
    savedCaption: 'Movimentações salvas, por nome',
    deleteSavedNamed: (name: string) => `Excluir ${name} salva`,
    deleteSavedTitle: 'Excluir movimentação salva?',
    deleteSavedMessage: (name: string) =>
      `"${name}" deixará de ser sugerida. As movimentações já adicionadas continuam como estão.`,
    deleteSaved: 'Excluir movimentação salva',
    savedDeleted: (name: string) => `"${name}" salva foi excluída.`,
    notSet: 'Não definido',
    editSavedNamed: (name: string) => `Editar ${name} salva`,
    editSavedTitle: 'Editar movimentação salva',
    savedUpdated: (name: string) => `"${name}" salva foi atualizada.`,
    savedNameUsed: 'Já existe uma movimentação salva com este nome.',
    amountOptional: (symbol: string) => `Valor total (${symbol}, opcional)`,
    categoryOptional: 'Categoria (opcional)',
    noCategory: 'Nenhuma',
    installmentsOptional: 'Parcelas (opcional)',
    installmentsSavedHint: 'Deixe vazio ou 1 para pagamento à vista.',
  },
}
