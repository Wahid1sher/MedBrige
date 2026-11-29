/**
 * Interface copy in plain language, one dictionary per language.
 *
 * Adding a language is one more entry here plus one line in `languages`; the switcher and the
 * stored preference pick it up automatically. Long explanatory pages keep their English text
 * until a translation is supplied, so a missing key always falls back to English instead of
 * showing a raw key.
 */
export type LanguageId = 'en' | 'es';

export const languages: { id: LanguageId; label: string; short: string }[] = [
  { id: 'en', label: 'English', short: 'EN' },
  { id: 'es', label: 'Español', short: 'ES' },
];

const en = {
  'nav.today': 'Today',
  'nav.documents': 'Documents',
  'nav.medicines': 'Medicines',
  'nav.schedule': 'Schedule',
  'nav.next': 'Next steps',
  'nav.how': 'How it works',
  'nav.more': 'More',
  'nav.workspace': 'Workspace',
  'nav.mobile': 'Mobile workspace',

  'chrome.tagline': 'A little clearer, together.',
  'chrome.yourSpace': 'YOUR SPACE',
  'chrome.breadcrumb': 'Your space',
  'chrome.addDocument': 'Add document',
  'chrome.takeTour': 'Take a tour',
  'chrome.research': 'Research preview',
  'chrome.session': 'Session only',
  'chrome.newReview': 'New review',
  'chrome.skip': 'Skip to content',
  'chrome.legal': 'Terms, privacy & safety',
  'chrome.gp': 'GP summary',
  'chrome.menu': 'Menu',
  'chrome.closeMenu': 'Close menu',

  'reading.title': 'Reading',
  'reading.heading': 'Reading & contrast',
  'reading.body':
    'Adjust page text and contrast. Only these display preferences are remembered on this device.',
  'reading.large': 'Larger page text',
  'reading.contrast': 'High contrast cards',
  'reading.footnote': 'Privacy controls and tour keep their existing appearance.',

  'lang.title': 'Language',
  'lang.choose': 'Choose language',
  'lang.note':
    'Navigation, page titles and the medicine sheet switch language. Longer explanations stay in English for now.',

  'docs.label': 'YOUR DOCUMENTS',
  'docs.title1': 'Everything you were',
  'docs.title2': 'handed, in one place.',
  'docs.sub':
    'Each file keeps its original wording. The reviewed plan sits beside it, never instead of it.',
  'docs.inFile': 'IN THIS FILE',
  'docs.summary': 'SUMMARY',
  'docs.readOriginal': 'Read the original text',
  'docs.backSummary': 'Back to the summary',
  'docs.all': 'All documents',
  'docs.original': 'ORIGINAL TEXT',
  'docs.replace': 'Replace this file',
  'cta.seeMeds': 'See the medicines',

  'ph.title': 'YOUR PHARMACY',
  'ph.directions': 'Directions',
  'ph.call': 'Call',
  'ph.note':
    'MedBrige never sends a prescription. This is the pharmacy named in your papers, with its own directions and phone number.',
  'ph.none': 'No pharmacy is named in your papers yet.',

  'meds.label': 'YOUR MEDICINES',
  'meds.title': 'Your medicines.',
  'meds.sub': 'Compare each one with your papers, check its times, then mark it checked.',
  'meds.takenToday': '{n} taken today',
  'meds.add': 'Add a medicine',
  'meds.tabCheck': 'To check',
  'meds.tabDone': 'Checked',
  'meds.noDetails': 'Details not found. Check your papers.',
  'meds.noTimes': 'No times chosen yet',
  'meds.empty':
    'Add your discharge papers and MedBrige will find the medicines, or add one yourself.',
  'meds.allChecked': 'All checked.',
  'meds.onDay': 'Your medicines are on your day.',
  'meds.seeDay': 'See my day',
  'meds.nothingChecked': 'Nothing checked yet. Open “To check” to start.',
  'meds.safety': 'Not medical advice. Confirm your list with your pharmacist.',
  'meds.selected': 'SELECTED MEDICINE',
  'meds.choose': 'Choose a medicine',
  'meds.noStrength': 'Strength not found in the papers',
  'meds.pickOne': 'Pick one from the list to check it and choose its times.',
  'meds.amount': 'AMOUNT',
  'meds.howOften': 'HOW OFTEN',
  'meds.notFound': 'Not found',
  'meds.original': 'Original wording',
  'meds.noQuote': 'No source quote entered.',
  'meds.when': 'WHEN WILL YOU TAKE IT?',
  'meds.anotherTime': 'Another time',
  'meds.markChecked': 'Mark as checked',
  'meds.checkedUndo': 'Checked · tap to undo',
  'meds.recordTaken': 'Record {time} taken',
  'meds.askTeam': 'Ask my care team',
  'meds.remove': 'Remove',
  'meds.statusPaused': 'Paused',
  'meds.statusNeeded': 'As needed',
  'meds.statusChecked': 'Checked',
  'meds.statusToCheck': 'To check',
  'meds.morning': 'Morning',
  'meds.midday': 'Midday',
  'meds.evening': 'Evening',
  'meds.bedtime': 'Bedtime',

  'schedule.label': 'YOUR SCHEDULE',
  'schedule.title1': 'The day,',
  'schedule.title2': 'in four quiet parts.',
  'schedule.sub':
    'Your reviewed times, grouped by the part of the day they belong to. Record what happened, at your own pace.',

  'care.label': 'WHAT COMES NEXT',
  'care.title': 'Your next steps.',
  'care.sub': 'From your discharge papers, in their own words.',

  'how.label': 'HOW IT WORKS',
  'how.title1': 'Two models.',
  'how.title2': 'One quiet decision.',
  'how.sub':
    'Keep what can stay on this device, choose what may leave, and review every instruction against the original.',

  'example.on': 'Fictional example',
  'example.off': 'Explore an example',
  'example.note': 'Fictional example · changes stay separate from your own plan.',

  'footer.research': 'Research preview · Fictional documents only',
  'footer.notFor': 'Not for medication or emergency decisions.',

  'cta.addDoc': 'Add your document',
  'cta.continue': 'Continue your review',
  'cta.extract': 'Extract instructions',
  'cta.printGp': 'Print for the GP',
  'cta.summaryGp': 'Summary for your GP',
  'cta.openSchedule': 'Open the schedule',
};

type Key = keyof typeof en;

const es: Partial<Record<Key, string>> = {
  'nav.today': 'Hoy',
  'nav.documents': 'Documentos',
  'nav.medicines': 'Medicamentos',
  'nav.schedule': 'Horario',
  'nav.next': 'Próximos pasos',
  'nav.how': 'Cómo funciona',
  'nav.more': 'Más',
  'nav.workspace': 'Espacio de trabajo',
  'nav.mobile': 'Espacio de trabajo móvil',

  'chrome.tagline': 'Un poco más claro, juntos.',
  'chrome.yourSpace': 'TU ESPACIO',
  'chrome.breadcrumb': 'Tu espacio',
  'chrome.addDocument': 'Añadir documento',
  'chrome.takeTour': 'Hacer un recorrido',
  'chrome.research': 'Vista previa de investigación',
  'chrome.session': 'Solo en esta sesión',
  'chrome.newReview': 'Nueva revisión',
  'chrome.skip': 'Saltar al contenido',
  'chrome.legal': 'Términos, privacidad y seguridad',
  'chrome.gp': 'Resumen para el médico',
  'chrome.menu': 'Menú',
  'chrome.closeMenu': 'Cerrar menú',

  'reading.title': 'Lectura',
  'reading.heading': 'Lectura y contraste',
  'reading.body':
    'Ajusta el texto y el contraste de la página. Solo estas preferencias de visualización se guardan en este dispositivo.',
  'reading.large': 'Texto más grande',
  'reading.contrast': 'Tarjetas con más contraste',
  'reading.footnote': 'Los controles de privacidad y el recorrido mantienen su aspecto.',

  'lang.title': 'Idioma',
  'lang.choose': 'Elegir idioma',
  'lang.note':
    'La navegación, los títulos de las páginas y la ficha del medicamento cambian de idioma. Las explicaciones más largas siguen en inglés por ahora.',

  'docs.label': 'TUS DOCUMENTOS',
  'docs.title1': 'Todo lo que te',
  'docs.title2': 'entregaron, en un lugar.',
  'docs.sub':
    'Cada archivo conserva su redacción original. El plan revisado va al lado, nunca en su lugar.',
  'docs.inFile': 'EN ESTE ARCHIVO',
  'docs.summary': 'RESUMEN',
  'docs.readOriginal': 'Leer el texto original',
  'docs.backSummary': 'Volver al resumen',
  'docs.all': 'Todos los documentos',
  'docs.original': 'TEXTO ORIGINAL',
  'docs.replace': 'Reemplazar este archivo',
  'cta.seeMeds': 'Ver los medicamentos',

  'ph.title': 'TU FARMACIA',
  'ph.directions': 'Cómo llegar',
  'ph.call': 'Llamar',
  'ph.note':
    'MedBrige nunca envía una receta. Esta es la farmacia que aparece en tus papeles, con sus propias indicaciones y teléfono.',
  'ph.none': 'Todavía no hay ninguna farmacia en tus papeles.',

  'meds.label': 'TUS MEDICAMENTOS',
  'meds.title': 'Tus medicamentos.',
  'meds.sub': 'Compara cada uno con tus papeles, revisa sus horarios y márcalo como comprobado.',
  'meds.takenToday': '{n} tomados hoy',
  'meds.add': 'Añadir un medicamento',
  'meds.tabCheck': 'Por comprobar',
  'meds.tabDone': 'Comprobados',
  'meds.noDetails': 'No se encontraron detalles. Revisa tus papeles.',
  'meds.noTimes': 'Aún no hay horarios',
  'meds.empty':
    'Añade tus papeles del alta y MedBrige encontrará los medicamentos, o añade uno tú mismo.',
  'meds.allChecked': 'Todo comprobado.',
  'meds.onDay': 'Tus medicamentos están en tu día.',
  'meds.seeDay': 'Ver mi día',
  'meds.nothingChecked': 'Nada comprobado todavía. Abre «Por comprobar» para empezar.',
  'meds.safety': 'No es consejo médico. Confirma tu lista con tu farmacéutico.',
  'meds.selected': 'MEDICAMENTO SELECCIONADO',
  'meds.choose': 'Elige un medicamento',
  'meds.noStrength': 'No se encontró la dosis en los papeles',
  'meds.pickOne': 'Elige uno de la lista para comprobarlo y escoger sus horarios.',
  'meds.amount': 'CANTIDAD',
  'meds.howOften': 'CON QUÉ FRECUENCIA',
  'meds.notFound': 'No encontrado',
  'meds.original': 'Redacción original',
  'meds.noQuote': 'No se ha introducido ninguna cita de origen.',
  'meds.when': '¿CUÁNDO LO VAS A TOMAR?',
  'meds.anotherTime': 'Otra hora',
  'meds.markChecked': 'Marcar como comprobado',
  'meds.checkedUndo': 'Comprobado · toca para deshacer',
  'meds.recordTaken': 'Registrar {time} como tomado',
  'meds.askTeam': 'Preguntar a mi equipo',
  'meds.remove': 'Eliminar',
  'meds.statusPaused': 'En pausa',
  'meds.statusNeeded': 'Según necesidad',
  'meds.statusChecked': 'Comprobado',
  'meds.statusToCheck': 'Por comprobar',
  'meds.morning': 'Mañana',
  'meds.midday': 'Mediodía',
  'meds.evening': 'Tarde',
  'meds.bedtime': 'Antes de dormir',

  'schedule.label': 'TU HORARIO',
  'schedule.title1': 'El día,',
  'schedule.title2': 'en cuatro partes tranquilas.',
  'schedule.sub':
    'Tus horarios revisados, agrupados por la parte del día a la que pertenecen. Registra lo que pasó, a tu ritmo.',

  'care.label': 'QUÉ VIENE DESPUÉS',
  'care.title': 'Tus próximos pasos.',
  'care.sub': 'De tus papeles del alta, con sus propias palabras.',

  'how.label': 'CÓMO FUNCIONA',
  'how.title1': 'Dos modelos.',
  'how.title2': 'Una decisión tranquila.',
  'how.sub':
    'Conserva lo que puede quedarse en este dispositivo, elige qué puede salir y revisa cada indicación con el original.',

  'example.on': 'Ejemplo ficticio',
  'example.off': 'Explorar un ejemplo',
  'example.note': 'Ejemplo ficticio · los cambios quedan aparte de tu propio plan.',

  'footer.research': 'Vista previa de investigación · Solo documentos ficticios',
  'footer.notFor': 'No sirve para decisiones de medicación ni emergencias.',

  'cta.addDoc': 'Añade tu documento',
  'cta.continue': 'Continuar tu revisión',
  'cta.extract': 'Extraer indicaciones',
  'cta.printGp': 'Imprimir para el médico',
  'cta.summaryGp': 'Resumen para tu médico',
  'cta.openSchedule': 'Abrir el horario',
};

export type MessageKey = Key;
export const messages: Record<LanguageId, Partial<Record<Key, string>>> = { en, es };
export const fallback = en;
