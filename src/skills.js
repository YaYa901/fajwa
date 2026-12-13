import { normalizeText, stem } from './normalize.js';

// The public skills index only ever shows terms from this list. Anything else a
// user pastes into a job ad - a company name, a person, a project codename -
// stays out of the public aggregate, even though it still appears in that
// user's own report.
export const SKILLS = [
  // programming languages
  'JavaScript', 'TypeScript', 'Python', 'Java', 'C++', 'C#', 'PHP', 'Ruby', 'Go', 'Rust',
  'Kotlin', 'Swift', 'Dart', 'SQL', 'HTML', 'CSS', 'SASS', 'Bash', 'R', 'MATLAB',
  // frontend
  'React', 'React Native', 'Next.js', 'Vue', 'Angular', 'Svelte', 'Redux', 'Tailwind',
  'Bootstrap', 'jQuery', 'Webpack', 'Vite', 'Responsive Design', 'Accessibility', 'SEO',
  // backend and infrastructure
  'Node.js', 'Express', 'NestJS', 'Django', 'Flask', 'FastAPI', 'Laravel', 'Spring',
  'REST API', 'GraphQL', 'WebSockets', 'Docker', 'Kubernetes', 'Linux', 'Nginx',
  'CI/CD', 'AWS', 'Azure', 'Google Cloud', 'Firebase', 'Vercel', 'Redis', 'RabbitMQ',
  'Microservices', 'Git', 'GitHub', 'GitLab', 'Testing', 'Unit Testing', 'Jest',
  'Cypress', 'Playwright', 'Selenium', 'Debugging', 'Clean Code', 'Design Patterns',
  // data
  'Excel', 'Power BI', 'Tableau', 'Pandas', 'NumPy', 'Data Analysis', 'Data Visualization',
  'Machine Learning', 'Deep Learning', 'TensorFlow', 'PyTorch', 'NLP', 'Statistics',
  'ETL', 'Data Warehouse', 'Big Data', 'A/B Testing',
  // design
  'Figma', 'Photoshop', 'Illustrator', 'InDesign', 'After Effects', 'Premiere Pro',
  'Canva', 'UI Design', 'UX Design', 'UX Research', 'Wireframing', 'Prototyping',
  'Design System', 'Branding', 'Logo Design', 'Typography', 'Motion Graphics',
  'Video Editing', 'Photography', '3D Modeling', 'Blender',
  // product and business
  'Product Management', 'Agile', 'Scrum', 'Kanban', 'Jira', 'Trello', 'Notion',
  'Project Management', 'Business Analysis', 'Requirements Gathering', 'Documentation',
  'Stakeholder Management', 'Roadmap', 'User Stories',
  // marketing
  'Digital Marketing', 'Social Media', 'Content Writing', 'Copywriting', 'Email Marketing',
  'Google Analytics', 'Google Ads', 'Facebook Ads', 'Meta Ads', 'Campaign Management',
  'Market Research', 'Community Management', 'Influencer Marketing',
  // finance and admin
  'Accounting', 'Bookkeeping', 'Financial Analysis', 'Budgeting', 'Auditing',
  'Tax', 'Payroll', 'QuickBooks', 'SAP', 'Oracle', 'CRM', 'Salesforce', 'Customer Service',
  'Sales', 'Negotiation', 'Procurement', 'Inventory Management', 'Logistics',
  // operations and support
  'Technical Support', 'Troubleshooting', 'Networking', 'Windows Server', 'Active Directory',
  'Cybersecurity', 'Information Security', 'Penetration Testing', 'Incident Response',
  'IT Support', 'System Administration', 'Help Desk',
  // languages and general skills
  'English', 'Arabic', 'French', 'German', 'Translation', 'Teaching', 'Training',
  'Leadership', 'Teamwork', 'Communication', 'Problem Solving', 'Time Management',
  'Presentation Skills', 'Critical Thinking', 'Remote Work',
  // Arabic equivalents that show up in Egyptian job ads
  'جافاسكريبت', 'بايثون', 'جافا', 'رياكت', 'نود', 'قواعد البيانات', 'تحليل البيانات',
  'تصميم جرافيك', 'تصميم واجهات', 'تجربة المستخدم', 'التسويق الرقمي', 'التسويق الإلكتروني',
  'كتابة المحتوى', 'إدارة المشاريع', 'المحاسبة', 'المراجعة', 'المبيعات', 'خدمة العملاء',
  'الدعم الفني', 'الشبكات', 'أمن المعلومات', 'الموارد البشرية', 'التدريب', 'الترجمة',
  'التصميم', 'البرمجة', 'تطوير الويب', 'تطبيقات الموبايل', 'الذكاء الاصطناعي',
  'تعلم الآلة', 'إدارة البيانات', 'التخطيط', 'التواصل', 'العمل الجماعي', 'القيادة',
  'حل المشكلات', 'إدارة الوقت', 'الإنجليزية', 'العربية', 'الفرنسية',
];

const displayByKey = new Map();
for (const skill of SKILLS) {
  const key = stem(normalizeText(skill));
  if (!displayByKey.has(key)) displayByKey.set(key, skill);
}

export const PUBLIC_TERM_KEYS = new Set(displayByKey.keys());

export function canonicalSkill(key) {
  return displayByKey.get(key) ?? null;
}
