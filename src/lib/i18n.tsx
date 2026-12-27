import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Globe } from 'lucide-react';

export type AppLanguage = 'en' | 'hi' | 'gu' | 'es' | 'fr';

export interface LanguageOption {
  code: AppLanguage;
  label: string;
  nativeLabel: string;
  locale: string;
}

export const APP_LANGUAGES: LanguageOption[] = [
  { code: 'en', label: 'English', nativeLabel: 'English', locale: 'en-IN' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी', locale: 'hi-IN' },
  { code: 'gu', label: 'Gujarati', nativeLabel: 'ગુજરાતી', locale: 'gu-IN' },
  { code: 'es', label: 'Spanish', nativeLabel: 'Español', locale: 'es-ES' },
  { code: 'fr', label: 'French', nativeLabel: 'Français', locale: 'fr-FR' },
];

const STORAGE_KEY = 'akshar_language';

type TranslationDict = Record<string, string>;

const EN: TranslationDict = {
  // Navigation Groups
  'nav.group.workspace': 'Workspace',
  'nav.group.sales': 'Sales & Clients',
  'nav.group.delivery': 'Agency Delivery',
  'nav.group.collab': 'Collaboration',
  'nav.group.ops': 'Operations',
  // Sections
  'section.overview': 'My Day',
  'section.bi': 'BI Dashboards',
  'section.rewards': 'Rewards & XP',
  'section.leads': 'Leads',
  'section.opportunities': 'Opportunities',
  'section.activities': 'Activities & Timers',
  'section.activitiesShort': 'Activities',
  'section.clients': 'Clients',
  'section.tasks': 'Tasks',
  'section.tasksFull': 'Task Management',
  'section.projects': 'Projects',
  'section.approvals': 'Approvals',
  'section.discussions': 'Discussions',
  'section.discussionsFull': 'Discussions & Alerts',
  'section.finance': 'Finance',
  'section.workforce': 'Workforce & HRMS',
  'section.relationships': 'Data Hub',
  'section.fieldSales': 'Field Sales & Tours',
  'section.fieldService': 'Service, SLA & AMC',
  'section.orders': 'Orders & Inventory',
  'section.profile': 'My Profile',
  // Common Actions
  'action.signOut': 'Sign out',
  'action.signIn': 'Sign in',
  'action.createAccount': 'Create account',
  'action.save': 'Save',
  'action.saving': 'Saving...',
  'action.cancel': 'Cancel',
  'action.edit': 'Edit',
  'action.delete': 'Delete',
  'action.addLead': 'Add lead',
  'action.exportCsv': 'Export CSV',
  'action.checkIn': 'Check In',
  'action.checkOut': 'Check Out',
  'action.viewAll': 'View all',
  'action.sync': 'Sync Activities',
  'action.start': 'Start',
  'action.stop': 'Stop',
  'action.customize': 'Customize',
  'action.allUnits': 'All Units',
  'action.language': 'Language',
  // Greetings
  'greeting.morning': 'Good morning',
  'greeting.afternoon': 'Good afternoon',
  'greeting.evening': 'Good evening',
  // My Day
  'myday.todayTasksActivities': "Today's Tasks & Activities",
  'myday.todayTasksActivitiesSub': 'Synced CRM activities, daily tasks, running timers, and overdue items',
  'myday.todayLeadsCreated': "Today's Leads Created",
  'myday.leadsCreatedToday': 'Leads Created Today',
  'myday.todayDeadlines': "Today's Deadlines",
  'myday.workedHours': 'Worked Hours Today',
  'myday.workedHoursBreakdown': "Today's Worked Hours Breakdown",
  'myday.clearSchedule': 'Clear schedule for today',
  'myday.clearScheduleSub': 'Create a task or lead activity to see it automatically synced here.',
  'myday.noLeadsToday': 'No leads created yet today',
  'myday.noDeadlinesToday': 'No deadlines due today',
  'myday.quickShortcuts': 'Quick Module Shortcuts',
  'myday.badge.synced': 'Synced',
  'myday.badge.activity': 'Activity',
  'myday.badge.task': 'Task',
  'myday.estimatedValue': 'estimated value',
  'myday.completed': 'completed',
  'myday.totalScheduled': 'total scheduled',
  'myday.target': 'Target',
  'myday.left': 'left',
  'myday.targetMet': 'Target met',
  'myday.overtime': 'overtime',
  // Profile
  'profile.title': 'My Profile',
  'profile.subtitle': 'Manage your personal employee details synced directly with Workforce & HRMS.',
  'profile.linked': 'Linked to Workforce & HRMS',
  'profile.unlinked': 'No employee record linked yet',
  'profile.createProfile': 'Create Employee Profile',
  'profile.editProfile': 'Edit Profile',
  'profile.saveChanges': 'Save Profile',
  'profile.deleteProfile': 'Delete Profile',
  'profile.languagePref': 'App Language Preference',
  'profile.languagePrefSub': 'Applies across the entire Akshar Digital ERP for this browser.',
  'profile.permissionsTitle': 'Workspace Access Permissions',
  'profile.permissionsSub': 'Managed by CRM Admins in Workforce & HRMS.',
  // Auth
  'auth.welcome': 'Sign in to your workspace',
  'auth.email': 'Work email',
  'auth.password': 'Password',
  'auth.fullName': 'Full name',
  'auth.confirmPassword': 'Confirm password',
  'auth.forgot': 'Forgot password?',
  'auth.loading': 'Loading Akshar Digital CRM...',
};

const HI: TranslationDict = {
  'nav.group.workspace': 'वर्कस्पेस',
  'nav.group.sales': 'सेल्स और क्लाइंट्स',
  'nav.group.delivery': 'एजेंसी डिलीवरी',
  'nav.group.collab': 'सहयोग',
  'nav.group.ops': 'ऑपरेशंस',
  'section.overview': 'मेरा दिन',
  'section.bi': 'BI डैशबोर्ड',
  'section.rewards': 'रिवॉर्ड्स और XP',
  'section.leads': 'लीड्स',
  'section.opportunities': 'अवसर',
  'section.activities': 'एक्टिविटीज़ और टाइमर',
  'section.activitiesShort': 'एक्टिविटीज़',
  'section.clients': 'क्लाइंट्स',
  'section.tasks': 'टास्क्स',
  'section.tasksFull': 'टास्क मैनेजमेंट',
  'section.projects': 'प्रोजेक्ट्स',
  'section.approvals': 'मंज़ूरियाँ',
  'section.discussions': 'चर्चा और अलर्ट्स',
  'section.discussionsFull': 'चर्चा और अलर्ट्स',
  'section.finance': 'फाइनेंस',
  'section.workforce': 'कर्मचारी और HRMS',
  'section.relationships': 'डेटा हब',
  'section.fieldSales': 'फील्ड सेल्स और टूर',
  'section.fieldService': 'सर्विस, SLA और AMC',
  'section.orders': 'ऑर्डर्स और इन्वेंटरी',
  'section.profile': 'मेरी प्रोफ़ाइल',
  'action.signOut': 'साइन आउट',
  'action.signIn': 'साइन इन',
  'action.createAccount': 'खाता बनाएं',
  'action.save': 'सहेजें',
  'action.saving': 'सहेजा जा रहा है...',
  'action.cancel': 'रद्द करें',
  'action.edit': 'संपादित करें',
  'action.delete': 'हटाएं',
  'action.addLead': 'लीड जोड़ें',
  'action.exportCsv': 'CSV निर्यात',
  'action.checkIn': 'चेक इन',
  'action.checkOut': 'चेक आउट',
  'action.viewAll': 'सभी देखें',
  'action.sync': 'एक्टिविटी सिंक करें',
  'action.start': 'शुरू करें',
  'action.stop': 'रोकें',
  'action.customize': 'कस्टमाइज़ करें',
  'action.allUnits': 'सभी यूनिट्स',
  'action.language': 'भाषा',
  'greeting.morning': 'सुप्रभात',
  'greeting.afternoon': 'नमस्कार',
  'greeting.evening': 'शुभ संध्या',
  'myday.todayTasksActivities': 'आज के टास्क्स और एक्टिविटीज़',
  'myday.todayTasksActivitiesSub': 'सिंक की गई CRM एक्टिविटीज़, दैनिक टास्क्स, सक्रिय टाइमर और बाकी कार्य',
  'myday.todayLeadsCreated': 'आज बनाई गई लीड्स',
  'myday.leadsCreatedToday': 'आज नई लीड्स',
  'myday.todayDeadlines': 'आज की डेडलाइंस',
  'myday.workedHours': 'आज काम के घंटे',
  'myday.workedHoursBreakdown': 'आज के काम के घंटों का विवरण',
  'myday.clearSchedule': 'आज का शेड्यूल खाली है',
  'myday.clearScheduleSub': 'यहाँ स्वतः सिंक देखने के लिए कोई टास्क या लीड एक्टिविटी बनाएं।',
  'myday.noLeadsToday': 'आज अभी कोई लीड नहीं बनी है',
  'myday.noDeadlinesToday': 'आज कोई डेडलाइन नहीं है',
  'myday.quickShortcuts': 'त्वरित मॉड्यूल शॉर्टकट्स',
  'myday.badge.synced': 'सिंक्ड',
  'myday.badge.activity': 'एक्टिविटी',
  'myday.badge.task': 'टास्क',
  'myday.estimatedValue': 'अनुमानित मूल्य',
  'myday.completed': 'पूर्ण',
  'myday.totalScheduled': 'कुल निर्धारित',
  'myday.target': 'लक्ष्य',
  'myday.left': 'बाकी',
  'myday.targetMet': 'लक्ष्य पूरा',
  'myday.overtime': 'ओवरटाइम',
  'profile.title': 'मेरी प्रोफ़ाइल',
  'profile.subtitle': 'Workforce & HRMS से सीधे जुड़े अपने कर्मचारी विवरण प्रबंधित करें।',
  'profile.linked': 'Workforce & HRMS से जुड़ा है',
  'profile.unlinked': 'अभी कोई कर्मचारी रिकॉर्ड लिंक नहीं है',
  'profile.createProfile': 'कर्मचारी प्रोफ़ाइल बनाएं',
  'profile.editProfile': 'प्रोफ़ाइल संपादित करें',
  'profile.saveChanges': 'प्रोफ़ाइल सहेजें',
  'profile.deleteProfile': 'प्रोफ़ाइल हटाएं',
  'profile.languagePref': 'ऐप भाषा पसंद',
  'profile.languagePrefSub': 'यह पूरे Akshar Digital ERP में लागू होती है।',
  'profile.permissionsTitle': 'वर्कस्पेस अनुमतियाँ',
  'profile.permissionsSub': 'Workforce & HRMS में CRM एडमिन द्वारा प्रबंधित।',
  'auth.welcome': 'अपने वर्कस्पेस में साइन इन करें',
  'auth.email': 'कार्य ईमेल',
  'auth.password': 'पासवर्ड',
  'auth.fullName': 'पूरा नाम',
  'auth.confirmPassword': 'पासवर्ड की पुष्टि करें',
  'auth.forgot': 'पासवर्ड भूल गए?',
  'auth.loading': 'Akshar Digital CRM लोड हो रहा है...',
};

const GU: TranslationDict = {
  'nav.group.workspace': 'વર્કસ્પેસ',
  'nav.group.sales': 'સેલ્સ અને ક્લાયન્ટ્સ',
  'nav.group.delivery': 'એજન્સી ડિલિવરી',
  'nav.group.collab': 'સહયોગ',
  'nav.group.ops': 'ઓપરેશન્સ',
  'section.overview': 'મારો દિવસ',
  'section.bi': 'BI ડેશબોર્ડ્સ',
  'section.rewards': 'રિવોર્ડ્સ અને XP',
  'section.leads': 'લીડ્સ',
  'section.opportunities': 'તકો',
  'section.activities': 'એક્ટિવિટી અને ટાઈમર',
  'section.activitiesShort': 'એક્ટિવિટી',
  'section.clients': 'ક્લાયન્ટ્સ',
  'section.tasks': 'ટાસ્ક',
  'section.tasksFull': 'ટાસ્ક મેનેજમેન્ટ',
  'section.projects': 'પ્રોજેક્ટ્સ',
  'section.approvals': 'મંજૂરીઓ',
  'section.discussions': 'ચર્ચા અને એલર્ટ્સ',
  'section.discussionsFull': 'ચર્ચા અને એલર્ટ્સ',
  'section.finance': 'ફાઇનાન્સ',
  'section.workforce': 'કર્મચારી અને HRMS',
  'section.relationships': 'ડેટા હબ',
  'section.fieldSales': 'ફીલ્ડ સેલ્સ અને ટૂર',
  'section.fieldService': 'સર્વિસ, SLA અને AMC',
  'section.orders': 'ઓર્ડર અને ઇન્વેન્ટરી',
  'section.profile': 'મારી પ્રોફાઇલ',
  'action.signOut': 'સાઇન આઉટ',
  'action.signIn': 'સાઇન ઇન',
  'action.createAccount': 'ખાતું બનાવો',
  'action.save': 'સાચવો',
  'action.saving': 'સાચવી રહ્યું છે...',
  'action.cancel': 'રદ કરો',
  'action.edit': 'ફેરફાર કરો',
  'action.delete': 'કાઢી નાખો',
  'action.addLead': 'લીડ ઉમેરો',
  'action.exportCsv': 'CSV નિકાસ',
  'action.checkIn': 'ચેક ઇન',
  'action.checkOut': 'ચેક આઉટ',
  'action.viewAll': 'બધું જુઓ',
  'action.sync': 'એક્ટિવિટી સિંક કરો',
  'action.start': 'શરૂ કરો',
  'action.stop': 'રોકો',
  'action.customize': 'કસ્ટમાઇઝ કરો',
  'action.allUnits': 'બધા યુનિટ્સ',
  'action.language': 'ભાષા',
  'greeting.morning': 'સુપ્રભાત',
  'greeting.afternoon': 'શુભ બપોર',
  'greeting.evening': 'શુભ સાંજ',
  'myday.todayTasksActivities': 'આજના ટાસ્ક અને એક્ટિવિટી',
  'myday.todayTasksActivitiesSub': 'સિંક થયેલ CRM એક્ટિવિટી, દૈનિક ટાસ્ક, ચાલુ ટાઈમર અને બાકી કાર્યો',
  'myday.todayLeadsCreated': 'આજે બનેલી લીડ્સ',
  'myday.leadsCreatedToday': 'આજે નવી લીડ્સ',
  'myday.todayDeadlines': 'આજની ડેડલાઇન્સ',
  'myday.workedHours': 'આજે કામના કલાકો',
  'myday.workedHoursBreakdown': 'આજના કામના કલાકોની વિગત',
  'myday.clearSchedule': 'આજનું શેડ્યૂલ ખાલી છે',
  'myday.clearScheduleSub': 'અહીં આપમેળે સિંક જોવા માટે ટાસ્ક અથવા લીડ એક્ટિવિટી બનાવો.',
  'myday.noLeadsToday': 'આજે હજુ કોઈ લીડ બની નથી',
  'myday.noDeadlinesToday': 'આજે કોઈ ડેડલાઇન નથી',
  'myday.quickShortcuts': 'ઝડપી મોડ્યુલ શોર્ટકટ્સ',
  'myday.badge.synced': 'સિંક થયેલ',
  'myday.badge.activity': 'એક્ટિવિટી',
  'myday.badge.task': 'ટાસ્ક',
  'myday.estimatedValue': 'અંદાજિત મૂલ્ય',
  'myday.completed': 'પૂર્ણ',
  'myday.totalScheduled': 'કુલ નિર્ધારિત',
  'myday.target': 'લક્ષ્ય',
  'myday.left': 'બાકી',
  'myday.targetMet': 'લક્ષ્ય પૂર્ણ',
  'myday.overtime': 'ઓવરટાઇમ',
  'profile.title': 'મારી પ્રોફાઇલ',
  'profile.subtitle': 'Workforce & HRMS સાથે સીધા જોડાયેલા તમારા કર્મચારીની વિગતો મેનેજ કરો.',
  'profile.linked': 'Workforce & HRMS સાથે જોડાયેલ છે',
  'profile.unlinked': 'હજુ કોઈ કર્મચારી રેકોર્ડ લિંક નથી',
  'profile.createProfile': 'કર્મચારી પ્રોફાઇલ બનાવો',
  'profile.editProfile': 'પ્રોફાઇલ એડિટ કરો',
  'profile.saveChanges': 'પ્રોફાઇલ સાચવો',
  'profile.deleteProfile': 'પ્રોફાઇલ કાઢી નાખો',
  'profile.languagePref': 'એપ ભાષા પસંદગી',
  'profile.languagePrefSub': 'સમગ્ર Akshar Digital ERP માં આ ભાષા લાગુ પડશે.',
  'profile.permissionsTitle': 'વર્કસ્પેસ પરમિશન',
  'profile.permissionsSub': 'Workforce & HRMS માં CRM એડમિન દ્વારા સંચાલિત.',
  'auth.welcome': 'તમારા વર્કસ્પેસમાં સાઇન ઇન કરો',
  'auth.email': 'કામનું ઈમેલ',
  'auth.password': 'પાસવર્ડ',
  'auth.fullName': 'પૂરું નામ',
  'auth.confirmPassword': 'પાસવર્ડ કન્ફર્મ કરો',
  'auth.forgot': 'પાસવર્ડ ભૂલી ગયા છો?',
  'auth.loading': 'Akshar Digital CRM લોડ થઈ રહ્યું છે...',
};

const ES: TranslationDict = {
  'nav.group.workspace': 'Espacio de trabajo',
  'nav.group.sales': 'Ventas y Clientes',
  'nav.group.delivery': 'Entrega de Agencia',
  'nav.group.collab': 'Colaboración',
  'nav.group.ops': 'Operaciones',
  'section.overview': 'Mi Día',
  'section.bi': 'Paneles BI',
  'section.rewards': 'Recompensas y XP',
  'section.leads': 'Prospectos',
  'section.opportunities': 'Oportunidades',
  'section.activities': 'Actividades y Temporizadores',
  'section.activitiesShort': 'Actividades',
  'section.clients': 'Clientes',
  'section.tasks': 'Tareas',
  'section.tasksFull': 'Gestión de Tareas',
  'section.projects': 'Proyectos',
  'section.approvals': 'Aprobaciones',
  'section.discussions': 'Debates y Alertas',
  'section.discussionsFull': 'Debates y Alertas',
  'section.finance': 'Finanzas',
  'section.workforce': 'Personal y HRMS',
  'section.relationships': 'Centro de Datos',
  'section.fieldSales': 'Ventas de Campo y Giras',
  'section.fieldService': 'Servicio, SLA y AMC',
  'section.orders': 'Pedidos e Inventario',
  'section.profile': 'Mi Perfil',
  'action.signOut': 'Cerrar sesión',
  'action.signIn': 'Iniciar sesión',
  'action.createAccount': 'Crear cuenta',
  'action.save': 'Guardar',
  'action.saving': 'Guardando...',
  'action.cancel': 'Cancelar',
  'action.edit': 'Editar',
  'action.delete': 'Eliminar',
  'action.addLead': 'Añadir lead',
  'action.exportCsv': 'Exportar CSV',
  'action.checkIn': 'Registrar entrada',
  'action.checkOut': 'Registrar salida',
  'action.viewAll': 'Ver todo',
  'action.sync': 'Sincronizar actividades',
  'action.start': 'Iniciar',
  'action.stop': 'Detener',
  'action.customize': 'Personalizar',
  'action.allUnits': 'Todas las unidades',
  'action.language': 'Idioma',
  'greeting.morning': 'Buenos días',
  'greeting.afternoon': 'Buenas tardes',
  'greeting.evening': 'Buenas noches',
  'myday.todayTasksActivities': 'Tareas y Actividades de Hoy',
  'myday.todayTasksActivitiesSub': 'Actividades CRM sincronizadas, tareas diarias, temporizadores y vencidos',
  'myday.todayLeadsCreated': 'Prospectos creados hoy',
  'myday.leadsCreatedToday': 'Prospectos hoy',
  'myday.todayDeadlines': 'Vencimientos de hoy',
  'myday.workedHours': 'Horas trabajadas hoy',
  'myday.workedHoursBreakdown': 'Desglose de horas trabajadas hoy',
  'myday.clearSchedule': 'Agenda libre para hoy',
  'myday.clearScheduleSub': 'Crea una tarea o actividad de lead para sincronizarla aquí.',
  'myday.noLeadsToday': 'Aún no se crearon prospectos hoy',
  'myday.noDeadlinesToday': 'No hay vencimientos hoy',
  'myday.quickShortcuts': 'Accesos rápidos',
  'myday.badge.synced': 'Sincronizado',
  'myday.badge.activity': 'Actividad',
  'myday.badge.task': 'Tarea',
  'myday.estimatedValue': 'valor estimado',
  'myday.completed': 'completadas',
  'myday.totalScheduled': 'programadas',
  'myday.target': 'Meta',
  'myday.left': 'restante',
  'myday.targetMet': 'Meta cumplida',
  'myday.overtime': 'extra',
  'profile.title': 'Mi Perfil',
  'profile.subtitle': 'Gestiona tus datos de empleado vinculados con Personal y HRMS.',
  'profile.linked': 'Vinculado con Personal y HRMS',
  'profile.unlinked': 'Sin registro de empleado vinculado',
  'profile.createProfile': 'Crear perfil de empleado',
  'profile.editProfile': 'Editar perfil',
  'profile.saveChanges': 'Guardar perfil',
  'profile.deleteProfile': 'Eliminar perfil',
  'profile.languagePref': 'Idioma de la aplicación',
  'profile.languagePrefSub': 'Se aplica a todo Akshar Digital ERP en este navegador.',
  'profile.permissionsTitle': 'Permisos de acceso',
  'profile.permissionsSub': 'Administrado por administradores en Personal y HRMS.',
  'auth.welcome': 'Inicia sesión en tu espacio',
  'auth.email': 'Correo electrónico',
  'auth.password': 'Contraseña',
  'auth.fullName': 'Nombre completo',
  'auth.confirmPassword': 'Confirmar contraseña',
  'auth.forgot': '¿Olvidaste tu contraseña?',
  'auth.loading': 'Cargando Akshar Digital CRM...',
};

const FR: TranslationDict = {
  'nav.group.workspace': 'Espace de travail',
  'nav.group.sales': 'Ventes & Clients',
  'nav.group.delivery': 'Livraison Agence',
  'nav.group.collab': 'Collaboration',
  'nav.group.ops': 'Opérations',
  'section.overview': 'Ma Journée',
  'section.bi': 'Tableaux BI',
  'section.rewards': 'Récompenses & XP',
  'section.leads': 'Prospects',
  'section.opportunities': 'Opportunités',
  'section.activities': 'Activités & Chronos',
  'section.activitiesShort': 'Activités',
  'section.clients': 'Clients',
  'section.tasks': 'Tâches',
  'section.tasksFull': 'Gestion des Tâches',
  'section.projects': 'Projets',
  'section.approvals': 'Approbations',
  'section.discussions': 'Discussions & Alertes',
  'section.discussionsFull': 'Discussions & Alertes',
  'section.finance': 'Finance',
  'section.workforce': 'Équipe & HRMS',
  'section.relationships': 'Hub de Données',
  'section.fieldSales': 'Ventes Terrain & Tournées',
  'section.fieldService': 'Service, SLA & AMC',
  'section.orders': 'Commandes & Stocks',
  'section.profile': 'Mon Profil',
  'action.signOut': 'Déconnexion',
  'action.signIn': 'Connexion',
  'action.createAccount': 'Créer un compte',
  'action.save': 'Enregistrer',
  'action.saving': 'Enregistrement...',
  'action.cancel': 'Annuler',
  'action.edit': 'Modifier',
  'action.delete': 'Supprimer',
  'action.addLead': 'Ajouter un prospect',
  'action.exportCsv': 'Exporter CSV',
  'action.checkIn': 'Pointer l’arrivée',
  'action.checkOut': 'Pointer le départ',
  'action.viewAll': 'Tout voir',
  'action.sync': 'Synchroniser les activités',
  'action.start': 'Démarrer',
  'action.stop': 'Arrêter',
  'action.customize': 'Personnaliser',
  'action.allUnits': 'Toutes unités',
  'action.language': 'Langue',
  'greeting.morning': 'Bonjour',
  'greeting.afternoon': 'Bon après-midi',
  'greeting.evening': 'Bonsoir',
  'myday.todayTasksActivities': "Tâches et Activités d'Aujourd'hui",
  'myday.todayTasksActivitiesSub': 'Activités CRM synchronisées, tâches quotidiennes, chronos et retards',
  'myday.todayLeadsCreated': "Prospects créés aujourd'hui",
  'myday.leadsCreatedToday': "Prospects aujourd'hui",
  'myday.todayDeadlines': "Échéances d'aujourd'hui",
  'myday.workedHours': "Heures travaillées aujourd'hui",
  'myday.workedHoursBreakdown': "Détail des heures travaillées aujourd'hui",
  'myday.clearSchedule': "Aucun élément prévu aujourd'hui",
  'myday.clearScheduleSub': 'Créez une tâche ou activité pour la synchroniser ici.',
  'myday.noLeadsToday': "Aucun prospect créé aujourd'hui",
  'myday.noDeadlinesToday': "Aucune échéance aujourd'hui",
  'myday.quickShortcuts': 'Raccourcis rapides',
  'myday.badge.synced': 'Synchronisé',
  'myday.badge.activity': 'Activité',
  'myday.badge.task': 'Tâche',
  'myday.estimatedValue': 'valeur estimée',
  'myday.completed': 'terminées',
  'myday.totalScheduled': 'planifiées',
  'myday.target': 'Objectif',
  'myday.left': 'restant',
  'myday.targetMet': 'Objectif atteint',
  'myday.overtime': 'supplémentaire',
  'profile.title': 'Mon Profil',
  'profile.subtitle': 'Gérez vos informations employé synchronisées avec Équipe & HRMS.',
  'profile.linked': 'Lié à Équipe & HRMS',
  'profile.unlinked': 'Aucun profil employé lié',
  'profile.createProfile': 'Créer le profil employé',
  'profile.editProfile': 'Modifier le profil',
  'profile.saveChanges': 'Enregistrer le profil',
  'profile.deleteProfile': 'Supprimer le profil',
  'profile.languagePref': "Langue de l'application",
  'profile.languagePrefSub': "S'applique à tout Akshar Digital ERP dans ce navigateur.",
  'profile.permissionsTitle': "Permissions d'accès",
  'profile.permissionsSub': 'Géré par les admins dans Équipe & HRMS.',
  'auth.welcome': 'Connectez-vous à votre espace',
  'auth.email': 'E-mail professionnel',
  'auth.password': 'Mot de passe',
  'auth.fullName': 'Nom complet',
  'auth.confirmPassword': 'Confirmer le mot de passe',
  'auth.forgot': 'Mot de passe oublié ?',
  'auth.loading': 'Chargement de Akshar Digital CRM...',
};

const DICTIONARIES: Record<AppLanguage, TranslationDict> = {
  en: EN,
  hi: HI,
  gu: GU,
  es: ES,
  fr: FR,
};

interface LanguageContextValue {
  language: AppLanguage;
  locale: string;
  setLanguage: (lang: AppLanguage) => void;
  t: (key: string, fallback?: string) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  language: 'en',
  locale: 'en-IN',
  setLanguage: () => {},
  t: (key, fallback) => EN[key] || fallback || key,
});

function readStoredLanguage(): AppLanguage {
  if (typeof window === 'undefined') return 'en';
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === 'en' || raw === 'hi' || raw === 'gu' || raw === 'es' || raw === 'fr') {
      return raw;
    }
  } catch {
    // Ignore storage restrictions
  }
  return 'en';
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<AppLanguage>(readStoredLanguage);

  const setLanguage = useCallback((lang: AppLanguage) => {
    setLanguageState(lang);
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language;
    }
  }, [language]);

  const value = useMemo<LanguageContextValue>(() => {
    const meta = APP_LANGUAGES.find((l) => l.code === language) ?? APP_LANGUAGES[0];
    const dict = DICTIONARIES[language] ?? EN;
    return {
      language,
      locale: meta.locale,
      setLanguage,
      t: (key: string, fallback?: string) => dict[key] ?? EN[key] ?? fallback ?? key,
    };
  }, [language, setLanguage]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}

export function LanguageSelector({ compact = false }: { compact?: boolean }) {
  const { language, setLanguage, t } = useLanguage();
  return (
    <label
      className={`inline-flex items-center gap-1.5 bg-[#F7F7F5] border border-[#E5E5E2] rounded-md text-[#0A0A0A] ${
        compact ? 'px-2 py-1.5 text-xs' : 'px-3 py-2 text-sm'
      }`}
    >
      <Globe className="w-3.5 h-3.5 text-[#525252] shrink-0" aria-hidden="true" />
      <span className="sr-only">{t('action.language')}</span>
      <select
        aria-label={t('action.language')}
        value={language}
        onChange={(e) => setLanguage(e.target.value as AppLanguage)}
        className="bg-transparent font-medium text-[#0A0A0A] focus:outline-none cursor-pointer"
      >
        {APP_LANGUAGES.map((opt) => (
          <option key={opt.code} value={opt.code}>
            {compact ? opt.nativeLabel : `${opt.nativeLabel} (${opt.label})`}
          </option>
        ))}
      </select>
    </label>
  );
}
