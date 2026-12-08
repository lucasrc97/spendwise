import type { Language } from '@shared/types'

/** Text for the native dialogs the main process shows. */
const MESSAGES = {
  en: {
    keepOpen: 'Keep SpendWise open',
    closeWithoutSaving: 'Close without saving',
    unsavedTitle: 'Unsaved changes',
    unsavedMessage: 'Your latest changes could not be saved.',
    unsavedDetail: 'If you close now, they will be lost.',
    exportTitle: 'Export SpendWise data',
    importTitle: 'Import SpendWise data',
    ofxTitle: 'Import a bank statement (OFX)',
    ofxFilter: 'Bank statement (OFX)',
  },
  'pt-BR': {
    keepOpen: 'Manter o SpendWise aberto',
    closeWithoutSaving: 'Fechar sem salvar',
    unsavedTitle: 'Alterações não salvas',
    unsavedMessage: 'Não foi possível salvar suas últimas alterações.',
    unsavedDetail: 'Se você fechar agora, elas serão perdidas.',
    exportTitle: 'Exportar dados do SpendWise',
    importTitle: 'Importar dados do SpendWise',
    ofxTitle: 'Importar extrato bancário (OFX)',
    ofxFilter: 'Extrato bancário (OFX)',
  },
} satisfies Record<Language, Record<string, string>>

export const mainMessages = (lang: Language) => MESSAGES[lang]
