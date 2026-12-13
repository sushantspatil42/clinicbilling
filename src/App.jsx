import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Activity,
  FilePlus2,
  BarChart3,
  Users,
  Printer,
  Download,
  Search,
  CheckCircle2,
  Trash2,
  Plus,
  X,
  Phone,
  User,
  Calendar,
  IndianRupee,
  FileText,
  Sparkles,
  UserCheck,
  Settings,
  AlertCircle,
  Lock,
  Unlock,
  ShieldCheck,
  Edit3,
  ListPlus,
  Clock,
  CheckSquare,
  Camera,
  LogOut,
  Check,
  MessageCircle,
  Mail,
  Eye,
  EyeOff
} from 'lucide-react';

// Firebase SDK imports for live multi-device sync (Reception PC + Doctor Mobile)
import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  signInWithCustomToken,
  onAuthStateChanged
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  addDoc,
  onSnapshot,
  deleteDoc,
  doc,
  updateDoc,
  setDoc
} from 'firebase/firestore';

// ==========================================
// DEFAULT GYNECOLOGY & ULTRASOUND SCAN CATALOG
// ==========================================
const DEFAULT_SCAN_CATALOG = [
  { id: 'scan-1', name: 'Early Pregnancy / Viability Scan', price: 1200, order: 1 },
  { id: 'scan-2', name: 'NT / NB Scan (11-14 Weeks)', price: 1800, order: 2 },
  { id: 'scan-3', name: 'Anomaly / TIFFA Scan (18-22 Weeks)', price: 2800, order: 3 },
  { id: 'scan-4', name: 'Fetal Growth & Well-Being Scan', price: 1600, order: 4 },
  { id: 'scan-5', name: 'Obstetric Color Doppler Study', price: 2200, order: 5 },
  { id: 'scan-6', name: 'Pelvic Ultrasound (TAS / TVS)', price: 1300, order: 6 },
  { id: 'scan-7', name: 'Follicular Monitoring Study', price: 1000, order: 7 },
  { id: 'scan-8', name: '3D / 4D Fetal Ultrasound', price: 3200, order: 8 },
  { id: 'scan-9', name: 'Biophysical Profile (BPP)', price: 1500, order: 9 },
  { id: 'scan-10', name: 'Breast Ultrasound (Bilateral)', price: 1600, order: 10 }
];

const DEFAULT_CLINIC_SETTINGS = {
  clinicName: 'SUKRUTI FETAL CARE',
  clinicTagline: 'Caring for tender lives',
  headerTitle: 'Sukruti Fetal Care',
  logoUrl: '',
  headerBannerUrl: '',
  footerBannerUrl: '',
  invoiceAccentColor: '#54397E',
  doctorName: 'Dr. Ananya Deshmukh, MD (OBGYN), Fellowship in Fetal Medicine',
  regNumber: 'Reg. No: KMC-78452 | PCPNDT Reg: BLR/USG/2026/0419',
  address: '2nd Floor, Ashwini Medical Centre Building, Near Sapna Book House, Kolhapur Circle, Nehru Nagar, Belagavi.',
  phone: '9844828260, 8313553309',
  email: 'sukrutifetalcare@gmail.com',
  footerNote: '',
  doctorPin: '1234'
};

// ==========================================
// UTILITY HELPERS
// ==========================================
const getLocalISO = (dateObj) => {
  const offset = dateObj.getTimezoneOffset();
  const local = new Date(dateObj.getTime() - offset * 60 * 1000);
  return local.toISOString().split('T')[0];
};

const getTodayISO = () => getLocalISO(new Date());

const getCurrentWeekMondayISO = () => {
  const now = new Date();
  const day = now.getDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
  const diffToMonday = day === 0 ? 6 : day - 1;
  const monday = new Date(now);
  monday.setDate(now.getDate() - diffToMonday);
  return getLocalISO(monday);
};

const formatINR = (amount) => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(Number(amount) || 0);
};

const formatDisplayDate = (isoDate) => {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}-${parts[1]}-${parts[0]}`;
};

const formatDateTime = (timestamp) => {
  if (!timestamp) return '';
  const d = new Date(timestamp);
  if (isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  let hours = d.getHours();
  const mins = String(d.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  const hh = String(hours).padStart(2, '0');
  return `${dd}-${mm}-${yyyy}, ${hh}:${mins} ${ampm}`;
};

const isValidPhoneNumber = (value) => /^\d{10}$/.test(String(value || '').trim());

const toSafeFilePrefix = (rawName) => {
  const cleaned = String(rawName || 'Clinic')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || 'Clinic';
};

const toTitleCase = (str) =>
  String(str || '')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());

const hexToRgba = (hex, alpha = 1) => {
  const cleaned = String(hex || '#54397E').replace('#', '').trim();
  if (cleaned.length !== 6) return `rgba(84, 57, 126, ${alpha})`;
  const r = parseInt(cleaned.slice(0, 2), 16);
  const g = parseInt(cleaned.slice(2, 4), 16);
  const b = parseInt(cleaned.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return `rgba(84, 57, 126, ${alpha})`;
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

// Extracts a dominant, high-contrast brand color from an uploaded header banner image
const extractDominantBrandColor = (imgElement) => {
  try {
    const sampleW = 180;
    const sampleH = Math.max(24, Math.round((imgElement.height / Math.max(1, imgElement.width)) * sampleW));
    const canvas = document.createElement('canvas');
    canvas.width = sampleW;
    canvas.height = sampleH;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, sampleW, sampleH);
    ctx.drawImage(imgElement, 0, 0, sampleW, sampleH);

    const { data } = ctx.getImageData(0, 0, sampleW, sampleH);
    const buckets = new Map();

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const a = data[i + 3];
      if (a < 180) continue;

      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const sat = maxC === 0 ? 0 : (maxC - minC) / maxC;

      if (lum > 228 || lum < 18) continue;
      if (sat < 0.18 && lum > 170) continue;

      const key = `${Math.floor(r / 24)}-${Math.floor(g / 24)}-${Math.floor(b / 24)}`;
      const weight = 1 + sat * 4;
      const existing = buckets.get(key) || { weight: 0, rSum: 0, gSum: 0, bSum: 0, count: 0 };
      existing.weight += weight;
      existing.rSum += r;
      existing.gSum += g;
      existing.bSum += b;
      existing.count += 1;
      buckets.set(key, existing);
    }

    if (buckets.size === 0) return '#54397E';

    let best = null;
    buckets.forEach((val) => {
      if (!best || val.weight > best.weight) best = val;
    });

    let r = Math.round(best.rSum / best.count);
    let g = Math.round(best.gSum / best.count);
    let b = Math.round(best.bSum / best.count);

    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    if (lum > 135) {
      const scale = 115 / lum;
      r = Math.max(0, Math.min(255, Math.round(r * scale)));
      g = Math.max(0, Math.min(255, Math.round(g * scale)));
      b = Math.max(0, Math.min(255, Math.round(b * scale)));
    }

    const toHex = (n) => n.toString(16).padStart(2, '0').toUpperCase();
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  } catch (err) {
    console.warn('Color extraction fallback:', err);
    return '#54397E';
  }
};

// ==========================================
// ZERO-DEPENDENCY GENUINE .XLSX WORKBOOK GENERATOR
// ==========================================
const escapeXml = (val) =>
  String(val ?? '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const colIndexToLetter = (index) => {
  let letter = '';
  let n = index;
  while (n >= 0) {
    letter = String.fromCharCode((n % 26) + 65) + letter;
    n = Math.floor(n / 26) - 1;
  }
  return letter;
};

const buildWorksheetXml = (headers, rows, colWidths = []) => {
  const colsXml =
    colWidths.length > 0
      ? `<cols>${colWidths
          .map(
            (w, idx) =>
              `<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`
          )
          .join('')}</cols>`
      : '';

  const headerCells = headers
    .map(
      (h, cIdx) =>
        `<c r="${colIndexToLetter(cIdx)}1" t="inlineStr" s="1"><is><t>${escapeXml(h)}</t></is></c>`
    )
    .join('');

  const dataRowsXml = rows
    .map((row, rIdx) => {
      const rowNum = rIdx + 2;
      const cells = row
        .map((cellVal, cIdx) => {
          const ref = `${colIndexToLetter(cIdx)}${rowNum}`;
          if (typeof cellVal === 'number' && Number.isFinite(cellVal)) {
            return `<c r="${ref}"><v>${cellVal}</v></c>`;
          }
          return `<c r="${ref}" t="inlineStr"><is><t>${escapeXml(cellVal)}</t></is></c>`;
        })
        .join('');
      return `<row r="${rowNum}">${cells}</row>`;
    })
    .join('');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  ${colsXml}
  <sheetData>
    <row r="1">${headerCells}</row>
    ${dataRowsXml}
  </sheetData>
</worksheet>`;
};

const crc32Table = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

const computeCrc32 = (bytes) => {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = crc32Table[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
};

const createZipBlob = (files, mimeType) => {
  const encoder = new TextEncoder();
  const localChunks = [];
  const centralChunks = [];
  let offset = 0;

  files.forEach(({ name, content }) => {
    const nameBytes = encoder.encode(name);
    const dataBytes = encoder.encode(content);
    const crc = computeCrc32(dataBytes);
    const size = dataBytes.length;

    const localHeader = new ArrayBuffer(30);
    const lv = new DataView(localHeader);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);

    localChunks.push(new Uint8Array(localHeader), nameBytes, dataBytes);

    const centralHeader = new ArrayBuffer(46);
    const cv = new DataView(centralHeader);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);

    centralChunks.push(new Uint8Array(centralHeader), nameBytes);
    offset += 30 + nameBytes.length + size;
  });

  const centralDirSize = centralChunks.reduce((acc, c) => acc + c.length, 0);
  const eocd = new ArrayBuffer(22);
  const ev = new DataView(eocd);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralDirSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob([...localChunks, ...centralChunks, new Uint8Array(eocd)], {
    type: mimeType
  });
};

const generateXlsxBlob = (sheets) => {
  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${sheets
    .map(
      (_, idx) =>
        `<Override PartName="/xl/worksheets/sheet${idx + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    )
    .join('\n  ')}
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    ${sheets
      .map(
        (s, idx) =>
          `<sheet name="${escapeXml(s.name)}" sheetId="${idx + 1}" r:id="rId${idx + 1}"/>`
      )
      .join('\n    ')}
  </sheets>
</workbook>`;

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${sheets
    .map(
      (_, idx) =>
        `<Relationship Id="rId${idx + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${idx + 1}.xml"/>`
    )
    .join('\n  ')}
  <Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE2E8F0"/></patternFill></fill>
  </fills>
  <borders count="1">
    <border><left/><right/><top/><bottom/><diagonal/></border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="2">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
  </cellXfs>
</styleSheet>`;

  const zipFiles = [
    { name: '[Content_Types].xml', content: contentTypesXml },
    { name: '_rels/.rels', content: rootRelsXml },
    { name: 'xl/workbook.xml', content: workbookXml },
    { name: 'xl/_rels/workbook.xml.rels', content: workbookRelsXml },
    { name: 'xl/styles.xml', content: stylesXml },
    ...sheets.map((s, idx) => ({
      name: `xl/worksheets/sheet${idx + 1}.xml`,
      content: buildWorksheetXml(s.headers, s.rows, s.colWidths)
    }))
  ];

  return createZipBlob(
    zipFiles,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
};

// ==========================================
// MAIN APPLICATION COMPONENT
// ==========================================
export default function App() {
  // Navigation & Role Access State
  const [activeTab, setActiveTab] = useState('billing');
  const [isDoctorMode, setIsDoctorMode] = useState(false);

  // Firebase & Cloud Sync State
  const [db, setDb] = useState(null);
  const [user, setUser] = useState(null);
  const [appId, setAppId] = useState('gynaescan-clinic-default');
  const [isCloudConnected, setIsCloudConnected] = useState(false);

  // Clinic Staff Login & 5-Minute Idle Timeout State
  const [authInstance, setAuthInstance] = useState(null);
  const [hasFirebaseConfig, setHasFirebaseConfig] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [isLocalAuthenticated, setIsLocalAuthenticated] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [idleLockMessage, setIdleLockMessage] = useState('');
  const lastActivityRef = useRef(Date.now());

  // Core Data State
  const [invoices, setInvoices] = useState([]);
  const [scanCatalog, setScanCatalog] = useState(DEFAULT_SCAN_CATALOG);
  const [isCatalogSeededInCloud, setIsCatalogSeededInCloud] = useState(false);
  const [clinicSettings, setClinicSettings] = useState(DEFAULT_CLINIC_SETTINGS);
  const [settingsDraft, setSettingsDraft] = useState(null);
  const [toast, setToast] = useState(null);

  // Doctor Inline Header Name & Logo Edit State
  const [isEditingHeaderTitle, setIsEditingHeaderTitle] = useState(false);
  const [headerTitleDraft, setHeaderTitleDraft] = useState('');
  const logoFileInputRef = useRef(null);
  const headerBannerInputRef = useRef(null);
  const footerBannerInputRef = useRef(null);

  // Modals State
  const [printInvoice, setPrintInvoice] = useState(null);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [pendingProtectedTab, setPendingProtectedTab] = useState(null);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  // Receptionist "Request Edit" Modal State
  const [requestEditInvoice, setRequestEditInvoice] = useState(null);
  const [reqEditForm, setReqEditForm] = useState(null);
  const [reqEditPhoneError, setReqEditPhoneError] = useState('');
  const [reqEditReason, setReqEditReason] = useState('');

  // Doctor "Review Changes (Diff)" Modal State
  const [reviewDiffInvoice, setReviewDiffInvoice] = useState(null);

  // Doctor Direct Edit Invoice Modal State
  const [editingInvoice, setEditingInvoice] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [editPhoneError, setEditPhoneError] = useState('');

  // Preset Scan Catalog Management State (Doctor Only)
  const [newScanName, setNewScanName] = useState('');
  const [newScanPrice, setNewScanPrice] = useState('');
  const [editingScanId, setEditingScanId] = useState(null);
  const [editScanName, setEditScanName] = useState('');
  const [editScanPrice, setEditScanPrice] = useState('');

  // Receptionist New Invoice Form State
  const [patientName, setPatientName] = useState('');
  const [age, setAge] = useState('');
  const [phone, setPhone] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [showPhoneSuggestions, setShowPhoneSuggestions] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [referringDoctor, setReferringDoctor] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(getTodayISO());
  const [selectedScans, setSelectedScans] = useState([]);
  const [customScanName, setCustomScanName] = useState('');
  const [customScanPrice, setCustomScanPrice] = useState('');
  const [discount, setDiscount] = useState('0');
  const [paymentMode, setPaymentMode] = useState('UPI');
  const [notes, setNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Doctor Dashboard Filter State
  const [dateFilter, setDateFilter] = useState('today');
  const [customFrom, setCustomFrom] = useState(getTodayISO());
  const [customTo, setCustomTo] = useState(getTodayISO());
  const [searchQuery, setSearchQuery] = useState('');

  // Doctor Approvals History Filter State
  const [approvalHistoryFilter, setApprovalHistoryFilter] = useState('all');

  // Patients Directory Search State
  const [patientSearch, setPatientSearch] = useState('');

  // Resolved White-Label Clinic Display Values
  const activeClinicName =
    (clinicSettings.clinicName || clinicSettings.headerTitle || 'CLINIC DIAGNOSTICS').trim();
  const activeClinicTagline = (clinicSettings.clinicTagline || '').trim();
  const activeClinicAddress = (clinicSettings.address || '').trim();
  const activeClinicPhone = (clinicSettings.phone || '').trim();
  const activeClinicEmail = (clinicSettings.email || '').trim();

  // Toast helper
  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3800);
  };

  // ==========================================
  // INITIALIZE FIREBASE OR LOCALSTORAGE FALLBACK
  // ==========================================
  useEffect(() => {
    const savedLocalInvoices = localStorage.getItem('gynaescan_invoices_v2');
    if (savedLocalInvoices) {
      try {
        setInvoices(JSON.parse(savedLocalInvoices));
      } catch (e) {
        console.error('Error parsing local invoices', e);
      }
    }

    const savedLocalCatalog = localStorage.getItem('gynaescan_catalog_v2');
    if (savedLocalCatalog) {
      try {
        const parsedCat = JSON.parse(savedLocalCatalog);
        if (Array.isArray(parsedCat) && parsedCat.length > 0) {
          setScanCatalog(parsedCat);
        }
      } catch (e) {
        console.error('Error parsing local catalog', e);
      }
    }

    const savedLocalSettings = localStorage.getItem('gynaescan_settings_v2');
    if (savedLocalSettings) {
      try {
        setClinicSettings((prev) => ({ ...prev, ...JSON.parse(savedLocalSettings) }));
      } catch (e) {
        console.error('Error parsing local settings', e);
      }
    }

    let unsubAuth = () => {};
    try {
      const rawConfig = typeof __firebase_config !== 'undefined' ? __firebase_config : null;
      const currentAppId = typeof __app_id !== 'undefined' ? __app_id : 'gynaescan-clinic-default';
      setAppId(currentAppId);

      if (rawConfig) {
        const firebaseConfig = typeof rawConfig === 'string' ? JSON.parse(rawConfig) : rawConfig;
        const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
        const auth = getAuth(app);
        const firestore = getFirestore(app);
        setHasFirebaseConfig(true);
        setAuthInstance(auth);
        setDb(firestore);

        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          signInWithCustomToken(auth, __initial_auth_token).catch((authErr) => {
            console.warn('Custom token auth warning:', authErr);
          });
        }

        unsubAuth = onAuthStateChanged(auth, (currentUser) => {
          setUser(currentUser);
          setIsCloudConnected(!!currentUser);
          setAuthChecked(true);
        });
      } else {
        setHasFirebaseConfig(false);
        setAuthChecked(true);
      }
    } catch (err) {
      console.warn('Running in offline/local storage mode:', err);
      setHasFirebaseConfig(false);
      setAuthChecked(true);
    }

    return () => unsubAuth();
  }, []);

  const isAuthenticated = hasFirebaseConfig ? !!user : isLocalAuthenticated;

  // ==========================================
  // CLINIC LOGIN, SIGN OUT & 5-MINUTE IDLE AUTO-LOCK
  // ==========================================
  const handleClinicSignOut = async (reasonMessage = '') => {
    // Always exit Doctor Admin mode and close sensitive modals
    setIsDoctorMode(false);
    setIsEditingHeaderTitle(false);
    setActiveTab('billing');
    setShowSettingsModal(false);
    setShowPinModal(false);
    setEditingInvoice(null);
    setReviewDiffInvoice(null);
    setRequestEditInvoice(null);
    setPrintInvoice(null);

    if (reasonMessage) {
      setIdleLockMessage(reasonMessage);
    } else {
      setIdleLockMessage('');
    }

    if (hasFirebaseConfig && authInstance) {
      try {
        await signOut(authInstance);
      } catch (err) {
        console.error('Sign out error:', err);
      }
    } else {
      setIsLocalAuthenticated(false);
    }
  };

  const handleClinicSignIn = async (e) => {
    e.preventDefault();
    setLoginError('');
    const trimmedEmail = loginEmail.trim();
    if (!trimmedEmail || !loginPassword) {
      setLoginError('Please enter both your clinic email and password.');
      return;
    }

    setIsLoggingIn(true);
    try {
      if (hasFirebaseConfig && authInstance) {
        await signInWithEmailAndPassword(authInstance, trimmedEmail, loginPassword);
      } else {
        // Local / Preview fallback authentication
        setIsLocalAuthenticated(true);
      }
      setLoginPassword('');
      setIdleLockMessage('');
      lastActivityRef.current = Date.now();
      showToast('Signed in to Clinic Portal.');
    } catch (err) {
      console.error('Clinic sign-in error:', err);
      const code = err?.code || '';
      if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setLoginError('Invalid clinic email or password. Please try again.');
      } else if (code === 'auth/invalid-email') {
        setLoginError('Please enter a valid email address.');
      } else if (code === 'auth/user-disabled') {
        setLoginError('This staff account has been disabled by the Clinic Admin.');
      } else if (code === 'auth/too-many-requests') {
        setLoginError('Too many failed attempts. Please wait a few minutes and try again.');
      } else {
        setLoginError('Unable to sign in right now. Please check your internet connection.');
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  // Auto-lock Doctor View AND auto-logout to Clinic Login after 5 minutes of inactivity
  useEffect(() => {
    if (!isAuthenticated) return;

    const IDLE_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes
    const IDLE_WARNING_MS = 4.5 * 60 * 1000; // 4 minutes 30 seconds
    let warningTimer = null;
    let logoutTimer = null;

    const scheduleTimers = () => {
      if (warningTimer) clearTimeout(warningTimer);
      if (logoutTimer) clearTimeout(logoutTimer);

      warningTimer = setTimeout(() => {
        showToast('Session inactive — auto-locking in 30 seconds.', 'error');
      }, IDLE_WARNING_MS);

      logoutTimer = setTimeout(() => {
        handleClinicSignOut(
          'Session automatically locked after 5 minutes of inactivity. Please sign in again to continue.'
        );
      }, IDLE_TIMEOUT_MS);
    };

    const handleUserActivity = () => {
      const now = Date.now();
      if (now - lastActivityRef.current > 1000) {
        lastActivityRef.current = now;
        scheduleTimers();
      }
    };

    const activityEvents = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'click'];
    activityEvents.forEach((evt) => window.addEventListener(evt, handleUserActivity, { passive: true }));
    scheduleTimers();

    return () => {
      if (warningTimer) clearTimeout(warningTimer);
      if (logoutTimer) clearTimeout(logoutTimer);
      activityEvents.forEach((evt) => window.removeEventListener(evt, handleUserActivity));
    };
  }, [isAuthenticated, hasFirebaseConfig, authInstance]);

  // ==========================================
  // SUBSCRIBE TO FIRESTORE REAL-TIME DATA
  // ==========================================
  useEffect(() => {
    if (!db || !user) return;

    // Real-time listener for Invoices
    const invoicesRef = collection(db, 'artifacts', appId, 'public', 'data', 'invoices');
    const unsubInvoices = onSnapshot(
      invoicesRef,
      (snapshot) => {
        const list = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...docSnap.data()
        }));
        list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setInvoices(list);
        localStorage.setItem('gynaescan_invoices_v2', JSON.stringify(list));
      },
      (err) => console.error('Firestore invoices error:', err)
    );

    // Real-time listener for Preset Scan Catalog
    const catalogRef = collection(db, 'artifacts', appId, 'public', 'data', 'scanCatalog');
    const unsubCatalog = onSnapshot(
      catalogRef,
      (snapshot) => {
        if (!snapshot.empty) {
          setIsCatalogSeededInCloud(true);
          const catList = snapshot.docs.map((docSnap) => ({
            id: docSnap.id,
            ...docSnap.data()
          }));
          catList.sort((a, b) => (a.order || 0) - (b.order || 0));
          setScanCatalog(catList);
          localStorage.setItem('gynaescan_catalog_v2', JSON.stringify(catList));
        } else {
          setIsCatalogSeededInCloud(false);
        }
      },
      (err) => console.error('Catalog sync error:', err)
    );

    // Real-time listener for Clinic Settings
    const settingsDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'settings', 'clinic');
    const unsubSettings = onSnapshot(
      settingsDocRef,
      (docSnap) => {
        if (docSnap.exists()) {
          const merged = { ...DEFAULT_CLINIC_SETTINGS, ...docSnap.data() };
          setClinicSettings(merged);
          localStorage.setItem('gynaescan_settings_v2', JSON.stringify(merged));
        }
      },
      (err) => console.error('Settings sync error:', err)
    );

    return () => {
      unsubInvoices();
      unsubCatalog();
      unsubSettings();
    };
  }, [db, user, appId]);

  // ==========================================
  // ROLE-BASED ACCESS CONTROL (DOCTOR PIN)
  // ==========================================
  const handleTabClick = (targetTab) => {
    if (targetTab === 'billing') {
      setActiveTab('billing');
      return;
    }
    if (isDoctorMode) {
      setActiveTab(targetTab);
    } else {
      setPendingProtectedTab(targetTab);
      setPinInput('');
      setPinError('');
      setShowPinModal(true);
    }
  };

  const handleOpenDoctorLogin = () => {
    if (isDoctorMode) {
      setIsDoctorMode(false);
      setIsEditingHeaderTitle(false);
      setActiveTab('billing');
      showToast('Exited Doctor View. Switched back to Reception Desk.');
    } else {
      setPendingProtectedTab('dashboard');
      setPinInput('');
      setPinError('');
      setShowPinModal(true);
    }
  };

  const handleVerifyDoctorPin = (e) => {
    e.preventDefault();
    const expectedPin = String(clinicSettings.doctorPin || '1234').trim();
    if (pinInput.trim() === expectedPin) {
      setIsDoctorMode(true);
      setShowPinModal(false);
      setPinInput('');
      setPinError('');
      if (pendingProtectedTab) {
        setActiveTab(pendingProtectedTab);
        setPendingProtectedTab(null);
      }
      showToast('Doctor Admin Access Unlocked!');
    } else {
      setPinError('Incorrect Doctor PIN. Please try again.');
    }
  };

  // ==========================================
  // DERIVED PATIENT DIRECTORY & AUTO-IDS
  // ==========================================
  const uniquePatients = useMemo(() => {
    const map = new Map();
    const chronological = [...invoices].sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));

    chronological.forEach((inv) => {
      const key = inv.patientId || `${inv.phone}-${inv.patientName}`;
      if (!map.has(key)) {
        map.set(key, {
          patientId: inv.patientId || 'PT-1001',
          patientName: inv.patientName,
          age: inv.age,
          phone: inv.phone,
          totalVisits: 1,
          totalDiscount: Number(inv.discount) || 0,
          totalSpent: Number(inv.netAmount) || 0,
          lastVisit: inv.invoiceDate,
          scansHistory: inv.scans ? inv.scans.map((s) => s.name) : []
        });
      } else {
        const existing = map.get(key);
        existing.totalVisits += 1;
        existing.totalDiscount += Number(inv.discount) || 0;
        existing.totalSpent += Number(inv.netAmount) || 0;
        if (inv.invoiceDate >= existing.lastVisit) {
          existing.lastVisit = inv.invoiceDate;
          existing.age = inv.age;
          existing.phone = inv.phone;
          existing.patientName = inv.patientName;
        }
        if (inv.scans) {
          existing.scansHistory.push(...inv.scans.map((s) => s.name));
        }
      }
    });

    return Array.from(map.values()).reverse();
  }, [invoices]);

  const nextPatientId = useMemo(() => {
    if (selectedPatientId) return selectedPatientId;
    let maxNum = 1000;
    invoices.forEach((inv) => {
      if (inv.patientId && inv.patientId.startsWith('PT-')) {
        const num = parseInt(inv.patientId.replace('PT-', ''), 10);
        if (!isNaN(num) && num > maxNum) maxNum = num;
      }
    });
    return `PT-${maxNum + 1}`;
  }, [invoices, selectedPatientId]);

  const nextInvoiceNumber = useMemo(() => {
    const year = new Date().getFullYear();
    const prefix = `INV-${year}-`;
    let maxSeq = 0;
    invoices.forEach((inv) => {
      if (inv.invoiceNumber && inv.invoiceNumber.startsWith(prefix)) {
        const seq = parseInt(inv.invoiceNumber.replace(prefix, ''), 10);
        if (!isNaN(seq) && seq > maxSeq) maxSeq = seq;
      }
    });
    return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
  }, [invoices]);

  const phoneMatchingPatients = useMemo(() => {
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 2) return [];
    return uniquePatients
      .filter((p) => p.phone && p.phone.includes(digits))
      .slice(0, 5);
  }, [phone, uniquePatients]);

  const todaysInvoices = useMemo(() => {
    const today = getTodayISO();
    return invoices.filter((inv) => inv.invoiceDate === today);
  }, [invoices]);

  const pendingApprovalsCount = useMemo(() => {
    return invoices.filter((inv) => inv.editRequest && inv.editRequest.status === 'pending').length;
  }, [invoices]);

  const pendingApprovalInvoices = useMemo(() => {
    return invoices.filter((inv) => inv.editRequest && inv.editRequest.status === 'pending');
  }, [invoices]);

  const approvalHistoryRecords = useMemo(() => {
    const records = [];
    invoices.forEach((inv) => {
      if (Array.isArray(inv.editHistory) && inv.editHistory.length > 0) {
        inv.editHistory.forEach((entry) => {
          records.push({
            ...entry,
            invoiceId: inv.id,
            invoiceNumber: inv.invoiceNumber,
            patientId: inv.patientId,
            patientName: inv.patientName,
            invoiceDate: inv.invoiceDate
          });
        });
      } else if (inv.lastEditDecision && inv.lastEditDecision.status) {
        records.push({
          id: `legacy-${inv.id}-${inv.lastEditDecision.decidedAt || 0}`,
          status: inv.lastEditDecision.status,
          reason: inv.lastEditDecision.reason || '',
          decidedAt: inv.lastEditDecision.decidedAt || inv.lastApprovedAt || inv.createdAt,
          diffs: [],
          invoiceId: inv.id,
          invoiceNumber: inv.invoiceNumber,
          patientId: inv.patientId,
          patientName: inv.patientName,
          invoiceDate: inv.invoiceDate
        });
      }
    });
    records.sort((a, b) => (b.decidedAt || 0) - (a.decidedAt || 0));
    if (approvalHistoryFilter === 'approved') {
      return records.filter((r) => r.status === 'approved');
    }
    if (approvalHistoryFilter === 'rejected') {
      return records.filter((r) => r.status === 'rejected');
    }
    if (approvalHistoryFilter === 'doctor_edited') {
      return records.filter((r) => r.status === 'doctor_edited');
    }
    return records;
  }, [invoices, approvalHistoryFilter]);

  // ==========================================
  // NEW INVOICE HANDLERS (RECEPTIONIST & DOCTOR)
  // ==========================================
  const handleSelectReturningPatient = (patient) => {
    setPatientName(patient.patientName);
    setAge(String(patient.age || ''));
    const cleanPhone = String(patient.phone || '').replace(/\D/g, '').slice(0, 10);
    setPhone(cleanPhone);
    setPhoneError(cleanPhone.length > 0 && !isValidPhoneNumber(cleanPhone) ? 'Phone number must be exactly 10 digits.' : '');
    setShowPhoneSuggestions(false);
    setSelectedPatientId(patient.patientId);
    showToast(`Loaded returning patient ${patient.patientName} (${patient.patientId})`);
  };

  const toggleScanSelection = (scanItem) => {
    setSelectedScans((prev) => {
      const exists = prev.find((s) => s.id === scanItem.id);
      if (exists) {
        return prev.filter((s) => s.id !== scanItem.id);
      }
      return [...prev, { id: scanItem.id, name: scanItem.name, price: Number(scanItem.price) }];
    });
  };

  const handleAddCustomScanToBill = () => {
    if (!customScanName.trim() || !customScanPrice || Number(customScanPrice) <= 0) {
      showToast('Enter both custom scan name and valid price.', 'error');
      return;
    }
    const newCustom = {
      id: `custom-${Date.now()}`,
      name: customScanName.trim(),
      price: Number(customScanPrice)
    };
    setSelectedScans((prev) => [...prev, newCustom]);
    setCustomScanName('');
    setCustomScanPrice('');
  };

  const updateLineItemPrice = (id, newPrice) => {
    if (!isDoctorMode) return;
    setSelectedScans((prev) =>
      prev.map((item) => (item.id === id ? { ...item, price: Math.max(0, Number(newPrice) || 0) } : item))
    );
  };

  const removeLineItem = (id) => {
    setSelectedScans((prev) => prev.filter((item) => item.id !== id));
  };

  const subTotal = useMemo(() => {
    return selectedScans.reduce((sum, item) => sum + (Number(item.price) || 0), 0);
  }, [selectedScans]);

  const netPayable = useMemo(() => {
    const disc = Math.max(0, Number(discount) || 0);
    return Math.max(0, subTotal - disc);
  }, [subTotal, discount]);

  const handleSaveInvoice = async (postAction = false) => {
    if (!patientName.trim()) {
      showToast('Please enter Patient Name.', 'error');
      return;
    }
    if (!age || Number(age) <= 0 || Number(age) > 110) {
      showToast('Please enter a valid Age.', 'error');
      return;
    }
    const cleanPhone = phone.replace(/\D/g, '');
    if (!isValidPhoneNumber(cleanPhone)) {
      setPhoneError('Phone number must be exactly 10 digits.');
      showToast('Please enter a valid 10-digit Phone Number.', 'error');
      return;
    }
    setPhoneError('');
    if (selectedScans.length === 0) {
      showToast('Please select at least one Scanning Type.', 'error');
      return;
    }

    setIsSaving(true);
    const newInvoiceRecord = {
      invoiceNumber: nextInvoiceNumber,
      patientId: nextPatientId,
      patientName: patientName.trim(),
      age: Number(age),
      phone: cleanPhone,
      referringDoctor: referringDoctor.trim() || 'Self',
      invoiceDate,
      scans: selectedScans,
      subTotal,
      discount: Math.max(0, Number(discount) || 0),
      netAmount: netPayable,
      paymentMode,
      notes: notes.trim(),
      createdByRole: isDoctorMode ? 'Doctor' : 'Receptionist',
      editRequest: null,
      createdAt: Date.now()
    };

    try {
      let savedDoc = { ...newInvoiceRecord, id: `local-${Date.now()}` };

      if (isCloudConnected && db) {
        const invoicesRef = collection(db, 'artifacts', appId, 'public', 'data', 'invoices');
        const docRef = await addDoc(invoicesRef, newInvoiceRecord);
        savedDoc.id = docRef.id;
      } else {
        const updatedList = [savedDoc, ...invoices];
        setInvoices(updatedList);
        localStorage.setItem('gynaescan_invoices_v2', JSON.stringify(updatedList));
      }

      showToast(`Invoice ${savedDoc.invoiceNumber} saved & finalized!`);

      // Reset form for next patient
      setPatientName('');
      setAge('');
      setPhone('');
      setPhoneError('');
      setShowPhoneSuggestions(false);
      setSelectedPatientId('');
      setReferringDoctor('');
      setSelectedScans([]);
      setDiscount('0');
      setNotes('');

      if (postAction === true || postAction === 'print') {
        setPrintInvoice(savedDoc);
      } else if (postAction === 'whatsapp') {
        handleSendWhatsAppReceipt(savedDoc);
      }
    } catch (err) {
      console.error('Error saving invoice:', err);
      showToast('Failed to save invoice. Please try again.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // ==========================================
  // RECEPTIONIST "REQUEST EDIT" WORKFLOW
  // ==========================================
  const handleOpenRequestEdit = (inv) => {
    setRequestEditInvoice(inv);
    setReqEditPhoneError('');
    setReqEditReason(inv.editRequest?.reason || '');
    const draftBase = inv.editRequest?.status === 'pending' ? inv.editRequest.proposedData : inv;
    setReqEditForm({
      patientName: draftBase.patientName,
      age: String(draftBase.age),
      phone: String(draftBase.phone || '').replace(/\D/g, '').slice(0, 10),
      referringDoctor: draftBase.referringDoctor || 'Self',
      invoiceDate: draftBase.invoiceDate,
      paymentMode: draftBase.paymentMode || 'UPI',
      discount: String(draftBase.discount || 0),
      notes: draftBase.notes || '',
      scans: (draftBase.scans || []).map((s) => ({ ...s }))
    });
  };

  const handleToggleScanInReqEditForm = (catalogScan) => {
    setReqEditForm((prev) => {
      const exists = prev.scans.find((s) => s.name === catalogScan.name);
      if (exists) {
        return { ...prev, scans: prev.scans.filter((s) => s.name !== catalogScan.name) };
      }
      return {
        ...prev,
        scans: [...prev.scans, { id: catalogScan.id, name: catalogScan.name, price: Number(catalogScan.price) }]
      };
    });
  };

  const handleSubmitEditRequest = async (e) => {
    e.preventDefault();
    if (!requestEditInvoice || !reqEditForm) return;

    if (!reqEditForm.patientName.trim() || !reqEditForm.age || reqEditForm.scans.length === 0) {
      showToast('Patient name, age, and at least one scan are required.', 'error');
      return;
    }
    const cleanPhone = reqEditForm.phone.replace(/\D/g, '');
    if (!isValidPhoneNumber(cleanPhone)) {
      setReqEditPhoneError('Phone number must be exactly 10 digits.');
      showToast('Please enter a valid 10-digit Phone Number.', 'error');
      return;
    }
    if (!reqEditReason.trim()) {
      showToast('Please enter a brief reason for editing this invoice.', 'error');
      return;
    }

    const updatedSubTotal = reqEditForm.scans.reduce((sum, s) => sum + (Number(s.price) || 0), 0);
    const updatedDiscount = Math.max(0, Number(reqEditForm.discount) || 0);
    const updatedNet = Math.max(0, updatedSubTotal - updatedDiscount);

    const editRequestPayload = {
      status: 'pending',
      reason: reqEditReason.trim(),
      requestedAt: Date.now(),
      proposedData: {
        patientName: reqEditForm.patientName.trim(),
        age: Number(reqEditForm.age),
        phone: cleanPhone,
        referringDoctor: reqEditForm.referringDoctor.trim() || 'Self',
        invoiceDate: reqEditForm.invoiceDate,
        paymentMode: reqEditForm.paymentMode,
        scans: reqEditForm.scans,
        subTotal: updatedSubTotal,
        discount: updatedDiscount,
        netAmount: updatedNet,
        notes: reqEditForm.notes.trim()
      }
    };

    try {
      if (isCloudConnected && db && !String(requestEditInvoice.id).startsWith('local-')) {
        await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'invoices', requestEditInvoice.id), {
          editRequest: editRequestPayload
        });
      } else {
        const updatedList = invoices.map((inv) =>
          inv.id === requestEditInvoice.id ? { ...inv, editRequest: editRequestPayload } : inv
        );
        setInvoices(updatedList);
        localStorage.setItem('gynaescan_invoices_v2', JSON.stringify(updatedList));
      }
      setRequestEditInvoice(null);
      setReqEditForm(null);
      setReqEditReason('');
      showToast(`Edit request for ${requestEditInvoice.invoiceNumber} sent to Doctor for approval.`);
    } catch (err) {
      console.error('Submit edit request error:', err);
      showToast('Failed to submit edit request.', 'error');
    }
  };

  // ==========================================
  // DOCTOR DIFF REVIEW (APPROVE / REJECT)
  // ==========================================
  const computeInvoiceDiffs = (originalInv, proposed) => {
    if (!originalInv || !proposed) return [];
    const diffs = [];

    if (originalInv.patientName !== proposed.patientName) {
      diffs.push({ label: 'Patient Name', oldVal: originalInv.patientName, newVal: proposed.patientName });
    }
    if (Number(originalInv.age) !== Number(proposed.age)) {
      diffs.push({ label: 'Age', oldVal: `${originalInv.age} yrs`, newVal: `${proposed.age} yrs` });
    }
    if (String(originalInv.phone) !== String(proposed.phone)) {
      diffs.push({ label: 'Phone Number', oldVal: originalInv.phone, newVal: proposed.phone });
    }
    if ((originalInv.referringDoctor || 'Self') !== (proposed.referringDoctor || 'Self')) {
      diffs.push({
        label: 'Referring Doctor',
        oldVal: originalInv.referringDoctor || 'Self',
        newVal: proposed.referringDoctor || 'Self'
      });
    }
    if (originalInv.invoiceDate !== proposed.invoiceDate) {
      diffs.push({
        label: 'Invoice Date',
        oldVal: formatDisplayDate(originalInv.invoiceDate),
        newVal: formatDisplayDate(proposed.invoiceDate)
      });
    }

    const oldScansStr = (originalInv.scans || []).map((s) => `${s.name} (${formatINR(s.price)})`).join(', ');
    const newScansStr = (proposed.scans || []).map((s) => `${s.name} (${formatINR(s.price)})`).join(', ');
    if (oldScansStr !== newScansStr) {
      diffs.push({ label: 'Scanning Types', oldVal: oldScansStr || 'None', newVal: newScansStr || 'None' });
    }

    if (Number(originalInv.discount || 0) !== Number(proposed.discount || 0)) {
      diffs.push({
        label: 'Discount',
        oldVal: formatINR(originalInv.discount || 0),
        newVal: formatINR(proposed.discount || 0)
      });
    }
    if (Number(originalInv.netAmount || 0) !== Number(proposed.netAmount || 0)) {
      diffs.push({
        label: 'Net Payable Amount',
        oldVal: formatINR(originalInv.netAmount || 0),
        newVal: formatINR(proposed.netAmount || 0)
      });
    }
    if ((originalInv.paymentMode || 'UPI') !== (proposed.paymentMode || 'UPI')) {
      diffs.push({
        label: 'Payment Mode',
        oldVal: originalInv.paymentMode || 'UPI',
        newVal: proposed.paymentMode || 'UPI'
      });
    }
    if ((originalInv.notes || '') !== (proposed.notes || '')) {
      diffs.push({
        label: 'Clinical / Scan Notes',
        oldVal: originalInv.notes || '(None)',
        newVal: proposed.notes || '(None)'
      });
    }

    return diffs;
  };

  const getChangedFieldsDiff = (inv) => {
    if (!inv || !inv.editRequest || !inv.editRequest.proposedData) return [];
    return computeInvoiceDiffs(inv, inv.editRequest.proposedData);
  };

  const handleApproveEditRequest = async (inv) => {
    if (!isDoctorMode || !inv?.editRequest?.proposedData) return;
    const proposed = inv.editRequest.proposedData;
    const decidedAt = Date.now();
    const diffsSnapshot = getChangedFieldsDiff(inv);
    const historyEntry = {
      id: `hist-${decidedAt}`,
      status: 'approved',
      reason: inv.editRequest.reason || '',
      requestedAt: inv.editRequest.requestedAt || decidedAt,
      decidedAt,
      diffs: diffsSnapshot
    };
    const updatedHistory = [
      historyEntry,
      ...(Array.isArray(inv.editHistory) ? inv.editHistory : [])
    ];

    const appliedFields = {
      ...proposed,
      editRequest: null,
      lastApprovedAt: decidedAt,
      lastEditDecision: {
        status: 'approved',
        decidedAt,
        reason: inv.editRequest.reason || ''
      },
      editHistory: updatedHistory
    };

    try {
      if (isCloudConnected && db && !String(inv.id).startsWith('local-')) {
        await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'invoices', inv.id), appliedFields);
      } else {
        const updatedList = invoices.map((item) =>
          item.id === inv.id ? { ...item, ...appliedFields } : item
        );
        setInvoices(updatedList);
        localStorage.setItem('gynaescan_invoices_v2', JSON.stringify(updatedList));
      }
      setReviewDiffInvoice(null);
      showToast(`Approved & applied changes to ${inv.invoiceNumber}!`);
    } catch (err) {
      console.error('Approve edit error:', err);
      showToast('Failed to approve edit request.', 'error');
    }
  };

  const handleRejectEditRequest = async (inv) => {
    if (!isDoctorMode || !inv) return;
    const decidedAt = Date.now();
    const diffsSnapshot = getChangedFieldsDiff(inv);
    const historyEntry = {
      id: `hist-${decidedAt}`,
      status: 'rejected',
      reason: inv.editRequest?.reason || '',
      requestedAt: inv.editRequest?.requestedAt || decidedAt,
      decidedAt,
      diffs: diffsSnapshot
    };
    const updatedHistory = [
      historyEntry,
      ...(Array.isArray(inv.editHistory) ? inv.editHistory : [])
    ];

    const rejectedFields = {
      editRequest: null,
      lastEditDecision: {
        status: 'rejected',
        decidedAt,
        reason: inv.editRequest?.reason || ''
      },
      editHistory: updatedHistory
    };

    try {
      if (isCloudConnected && db && !String(inv.id).startsWith('local-')) {
        await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'invoices', inv.id), rejectedFields);
      } else {
        const updatedList = invoices.map((item) =>
          item.id === inv.id ? { ...item, ...rejectedFields } : item
        );
        setInvoices(updatedList);
        localStorage.setItem('gynaescan_invoices_v2', JSON.stringify(updatedList));
      }
      setReviewDiffInvoice(null);
      showToast(`Rejected edit request for ${inv.invoiceNumber}. Original invoice kept intact.`);
    } catch (err) {
      console.error('Reject edit error:', err);
      showToast('Failed to reject edit request.', 'error');
    }
  };

  // ==========================================
  // DOCTOR DIRECT EDIT & DELETE CONTROLS
  // ==========================================
  const handleOpenEditInvoice = (inv) => {
    if (!isDoctorMode) return;
    setEditingInvoice(inv);
    setEditPhoneError('');
    setEditForm({
      patientName: inv.patientName,
      age: String(inv.age),
      phone: String(inv.phone || '').replace(/\D/g, '').slice(0, 10),
      referringDoctor: inv.referringDoctor || 'Self',
      invoiceDate: inv.invoiceDate,
      paymentMode: inv.paymentMode || 'UPI',
      discount: String(inv.discount || 0),
      notes: inv.notes || '',
      scans: (inv.scans || []).map((s) => ({ ...s }))
    });
  };

  const handleToggleScanInEditForm = (catalogScan) => {
    setEditForm((prev) => {
      const exists = prev.scans.find((s) => s.name === catalogScan.name);
      if (exists) {
        return { ...prev, scans: prev.scans.filter((s) => s.name !== catalogScan.name) };
      }
      return {
        ...prev,
        scans: [...prev.scans, { id: catalogScan.id, name: catalogScan.name, price: Number(catalogScan.price) }]
      };
    });
  };

  const handleUpdateEditScanPrice = (idx, newPrice) => {
    setEditForm((prev) => ({
      ...prev,
      scans: prev.scans.map((s, i) => (i === idx ? { ...s, price: Math.max(0, Number(newPrice) || 0) } : s))
    }));
  };

  const handleSaveEditedInvoice = async (e) => {
    e.preventDefault();
    if (!isDoctorMode || !editingInvoice || !editForm) return;

    if (!editForm.patientName.trim() || !editForm.age || editForm.scans.length === 0) {
      showToast('Patient name, age, and at least one scan are required.', 'error');
      return;
    }
    const cleanPhone = editForm.phone.replace(/\D/g, '');
    if (!isValidPhoneNumber(cleanPhone)) {
      setEditPhoneError('Phone number must be exactly 10 digits.');
      showToast('Please enter a valid 10-digit Phone Number.', 'error');
      return;
    }

    const updatedSubTotal = editForm.scans.reduce((sum, s) => sum + (Number(s.price) || 0), 0);
    const updatedDiscount = Math.max(0, Number(editForm.discount) || 0);
    const updatedNet = Math.max(0, updatedSubTotal - updatedDiscount);
    const editedAt = Date.now();

    const proposedFields = {
      patientName: editForm.patientName.trim(),
      age: Number(editForm.age),
      phone: cleanPhone,
      referringDoctor: editForm.referringDoctor.trim() || 'Self',
      invoiceDate: editForm.invoiceDate,
      paymentMode: editForm.paymentMode,
      scans: editForm.scans,
      subTotal: updatedSubTotal,
      discount: updatedDiscount,
      netAmount: updatedNet,
      notes: editForm.notes.trim()
    };

    const diffsSnapshot = computeInvoiceDiffs(editingInvoice, proposedFields);
    const historyEntry = {
      id: `hist-${editedAt}`,
      status: 'doctor_edited',
      reason: 'Direct edit by Doctor',
      requestedAt: editedAt,
      decidedAt: editedAt,
      diffs: diffsSnapshot
    };
    const updatedHistory = [
      historyEntry,
      ...(Array.isArray(editingInvoice.editHistory) ? editingInvoice.editHistory : [])
    ];

    const updatedFields = {
      ...proposedFields,
      editRequest: null,
      lastEditDecision: {
        status: 'doctor_edited',
        decidedAt: editedAt,
        reason: 'Direct edit by Doctor'
      },
      editHistory: updatedHistory
    };

    try {
      if (isCloudConnected && db && !String(editingInvoice.id).startsWith('local-')) {
        await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'invoices', editingInvoice.id), updatedFields);
      } else {
        const updatedList = invoices.map((inv) =>
          inv.id === editingInvoice.id ? { ...inv, ...updatedFields } : inv
        );
        setInvoices(updatedList);
        localStorage.setItem('gynaescan_invoices_v2', JSON.stringify(updatedList));
      }
      setEditingInvoice(null);
      setEditForm(null);
      setEditPhoneError('');
      showToast(`Invoice ${editingInvoice.invoiceNumber} updated!`);
    } catch (err) {
      console.error('Update invoice error:', err);
      showToast('Failed to update invoice.', 'error');
    }
  };

  const handleDeleteInvoice = async (invoice) => {
    if (!isDoctorMode) return;
    try {
      if (isCloudConnected && db && !String(invoice.id).startsWith('local-')) {
        await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'invoices', invoice.id));
      } else {
        const updated = invoices.filter((item) => item.id !== invoice.id);
        setInvoices(updated);
        localStorage.setItem('gynaescan_invoices_v2', JSON.stringify(updated));
      }
      showToast(`Deleted invoice ${invoice.invoiceNumber}`);
    } catch (err) {
      console.error('Delete error:', err);
      showToast('Could not delete invoice.', 'error');
    }
  };

  // ==========================================
  // PRESET SCAN CATALOG MANAGEMENT (DOCTOR ONLY)
  // ==========================================
  const ensureCatalogSeededInCloud = async () => {
    if (!isCloudConnected || !db || isCatalogSeededInCloud) return;
    const catalogRef = collection(db, 'artifacts', appId, 'public', 'data', 'scanCatalog');
    for (let i = 0; i < scanCatalog.length; i++) {
      const s = scanCatalog[i];
      await addDoc(catalogRef, {
        name: s.name,
        price: Number(s.price),
        order: s.order || i + 1
      });
    }
    setIsCatalogSeededInCloud(true);
  };

  const handleAddCatalogScan = async (e) => {
    e.preventDefault();
    if (!isDoctorMode) return;
    const trimmedName = newScanName.trim();
    const numericPrice = Number(newScanPrice);
    if (!trimmedName || numericPrice <= 0) {
      showToast('Please enter a valid scan name and positive rate.', 'error');
      return;
    }

    const newItem = {
      name: trimmedName,
      price: numericPrice,
      order: scanCatalog.length + 1
    };

    try {
      if (isCloudConnected && db) {
        await ensureCatalogSeededInCloud();
        const catalogRef = collection(db, 'artifacts', appId, 'public', 'data', 'scanCatalog');
        await addDoc(catalogRef, newItem);
      } else {
        const localItem = { ...newItem, id: `scan-${Date.now()}` };
        const updated = [...scanCatalog, localItem];
        setScanCatalog(updated);
        localStorage.setItem('gynaescan_catalog_v2', JSON.stringify(updated));
      }
      setNewScanName('');
      setNewScanPrice('');
      showToast(`Added "${trimmedName}" to Preset Scan List!`);
    } catch (err) {
      console.error('Add scan error:', err);
      showToast('Failed to add new scan.', 'error');
    }
  };

  const handleStartEditCatalogScan = (scan) => {
    setEditingScanId(scan.id);
    setEditScanName(scan.name);
    setEditScanPrice(String(scan.price));
  };

  const handleSaveEditCatalogScan = async (scanId) => {
    if (!isDoctorMode) return;
    const trimmedName = editScanName.trim();
    const numericPrice = Number(editScanPrice);
    if (!trimmedName || numericPrice <= 0) {
      showToast('Please enter a valid scan name and positive rate.', 'error');
      return;
    }

    try {
      const updated = scanCatalog.map((s) =>
        s.id === scanId ? { ...s, name: trimmedName, price: numericPrice } : s
      );
      if (isCloudConnected && db) {
        if (!isCatalogSeededInCloud || String(scanId).startsWith('scan-')) {
          const catalogRef = collection(db, 'artifacts', appId, 'public', 'data', 'scanCatalog');
          for (let i = 0; i < updated.length; i++) {
            const item = updated[i];
            await addDoc(catalogRef, {
              name: item.name,
              price: Number(item.price),
              order: item.order || i + 1
            });
          }
          setIsCatalogSeededInCloud(true);
        } else {
          await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'scanCatalog', scanId), {
            name: trimmedName,
            price: numericPrice
          });
        }
      }
      setScanCatalog(updated);
      localStorage.setItem('gynaescan_catalog_v2', JSON.stringify(updated));
      setEditingScanId(null);
      showToast(`Updated "${trimmedName}" tariff!`);
    } catch (err) {
      console.error('Edit scan error:', err);
      showToast('Failed to update scan item.', 'error');
    }
  };

  const handleDeleteCatalogScan = async (scan) => {
    if (!isDoctorMode) return;
    try {
      const updated = scanCatalog.filter((s) => s.id !== scan.id);
      if (isCloudConnected && db) {
        if (!isCatalogSeededInCloud || String(scan.id).startsWith('scan-')) {
          const catalogRef = collection(db, 'artifacts', appId, 'public', 'data', 'scanCatalog');
          for (let i = 0; i < updated.length; i++) {
            const item = updated[i];
            await addDoc(catalogRef, {
              name: item.name,
              price: Number(item.price),
              order: item.order || i + 1
            });
          }
          setIsCatalogSeededInCloud(true);
        } else {
          await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'scanCatalog', scan.id));
        }
      }
      setScanCatalog(updated);
      localStorage.setItem('gynaescan_catalog_v2', JSON.stringify(updated));
      showToast(`Removed "${scan.name}" from Preset Scan List.`);
    } catch (err) {
      console.error('Delete scan error:', err);
      showToast('Failed to delete scan item.', 'error');
    }
  };

  // ==========================================
  // CLINIC LOGO & HEADER TITLE UPDATES (DOCTOR ONLY)
  // ==========================================
  const persistClinicBranding = async (partialSettings) => {
    const merged = { ...clinicSettings, ...partialSettings };
    setClinicSettings(merged);
    setSettingsDraft((prev) => (prev ? { ...prev, ...partialSettings } : prev));
    localStorage.setItem('gynaescan_settings_v2', JSON.stringify(merged));
    if (isCloudConnected && db) {
      const settingsDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'settings', 'clinic');
      await setDoc(settingsDocRef, merged, { merge: true });
    }
  };

  const handleOpenSettingsModal = () => {
    setSettingsDraft({ ...clinicSettings });
    setShowSettingsModal(true);
  };

  const handleLogoUpload = (e) => {
    if (!isDoctorMode) return;
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file (PNG, JPG, SVG, or WebP).', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = async () => {
        try {
          const maxDim = 220;
          let width = img.width;
          let height = img.height;
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          const compressedDataUrl = canvas.toDataURL('image/png', 0.9);
          await persistClinicBranding({ logoUrl: compressedDataUrl });
          showToast('Clinic logo updated!');
        } catch (err) {
          console.error('Logo upload error:', err);
          showToast('Failed to save clinic logo.', 'error');
        }
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleBannerUpload = (e, targetField) => {
    if (!isDoctorMode) return;
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file (PNG, JPG, or WebP).', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = async () => {
        try {
          const maxWidth = 1050;
          let width = img.width;
          let height = img.height;
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          const compressedBannerUrl = canvas.toDataURL('image/jpeg', 0.92);

          if (targetField === 'headerBannerUrl') {
            const matchedColor = extractDominantBrandColor(img);
            await persistClinicBranding({
              headerBannerUrl: compressedBannerUrl,
              invoiceAccentColor: matchedColor
            });
            showToast('Invoice header banner uploaded & table color matched!');
          } else {
            await persistClinicBranding({
              footerBannerUrl: compressedBannerUrl
            });
            showToast('Invoice footer banner uploaded!');
          }
        } catch (err) {
          console.error('Banner upload error:', err);
          showToast('Failed to save banner image.', 'error');
        }
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSaveHeaderTitleInline = async (e) => {
    e.preventDefault();
    if (!isDoctorMode) return;
    const cleaned = headerTitleDraft.trim();
    if (!cleaned) {
      showToast('Clinic header name cannot be empty.', 'error');
      return;
    }
    try {
      await persistClinicBranding({
        headerTitle: cleaned,
        clinicName: cleaned.toUpperCase()
      });
      setIsEditingHeaderTitle(false);
      showToast('Updated clinic name!');
    } catch (err) {
      console.error('Header title update error:', err);
      showToast('Failed to update clinic name.', 'error');
    }
  };

  // ==========================================
  // PRINT & DOWNLOAD RECEIPT HANDLERS
  // ==========================================
  const buildPrintableReceiptHTML = (inv, autoTriggerPrint = true) => {
    const accentColor = clinicSettings.invoiceAccentColor || '#54397E';
    const accentSoftBg = hexToRgba(accentColor, 0.08);
    const accentBadgeBg = hexToRgba(accentColor, 0.11);

    const upperClinicName = activeClinicName.toUpperCase();
    const titleWords = upperClinicName.split(/\s+/);
    const primaryBrandWord = titleWords[0] || upperClinicName;
    const secondaryBrandLine = titleWords.slice(1).join(' ');
    const signatoryClinicLabel = toTitleCase(activeClinicName);

    const scanRows = (inv.scans || [])
      .map(
        (item, idx) => `
          <tr style="background:${idx % 2 === 1 ? '#f8fafc' : '#ffffff'};">
            <td style="padding:12px 16px; border-bottom:1px solid #e2e8f0; color:#64748b; font-family:monospace; font-size:12px;">${String(idx + 1).padStart(2, '0')}</td>
            <td style="padding:12px 16px; border-bottom:1px solid #e2e8f0; font-weight:600; color:#0f172a;">${escapeXml(item.name)}</td>
            <td style="padding:12px 16px; border-bottom:1px solid #e2e8f0; text-align:right; font-weight:700; color:#0f172a;">${formatINR(item.price)}</td>
          </tr>
        `
      )
      .join('');

    const discountRow =
      Number(inv.discount) > 0
        ? `
          <div style="padding:9px 14px; display:flex; justify-content:space-between; color:#047857; border-bottom:1px solid #e2e8f0;">
            <span>Discount</span>
            <span style="font-weight:600;">- ${formatINR(inv.discount)}</span>
          </div>
        `
        : '';

    const headerSectionHtml = clinicSettings.headerBannerUrl
      ? `
        <div style="padding:18px 28px 12px 28px; text-align:center; background:#ffffff; border-bottom:1px solid #e2e8f0;">
          <img src="${clinicSettings.headerBannerUrl}" alt="Invoice Header" style="max-height:135px; max-width:100%; object-fit:contain; display:block; margin:0 auto;" />
        </div>
      `
      : `
        <div style="padding:24px 28px 16px 28px; background:#ffffff; display:flex; align-items:center; justify-content:center; gap:20px;">
          ${
            clinicSettings.logoUrl
              ? `<img src="${clinicSettings.logoUrl}" alt="Clinic Logo" style="width:86px; height:86px; object-fit:contain; flex-shrink:0;" />`
              : `<svg width="96" height="90" viewBox="0 0 140 130" fill="none" xmlns="http://www.w3.org/2000/svg" style="flex-shrink:0;">
                  <path d="M68 118 C32 104 12 76 14 45 C16 21 36 8 56 15 C61 17 65 20 68 24 C57 17 37 21 29 38 C22 54 27 78 48 95 C56 101 64 106 76 108 C71 112 69 115 68 118 Z" fill="#54397E"/>
                  <path d="M37 96 C46 103 57 107 69 108 C72 108 73 111 70 112 C56 113 43 108 34 100 Z" fill="#54397E"/>
                  <path d="M44 105 C53 110 63 113 74 113 C76 113 77 116 74 117 C62 118 51 114 41 108 Z" fill="#54397E"/>
                  <path d="M72 118 C108 104 128 76 126 45 C124 21 104 8 84 15 C79 17 75 20 72 24 C83 17 103 21 111 38 C118 54 113 78 92 95 C84 101 76 106 64 108 C69 112 71 115 72 118 Z" fill="#D82A5E"/>
                  <path d="M103 96 C94 103 83 107 71 108 C68 108 67 111 70 112 C84 113 97 108 106 100 Z" fill="#D82A5E"/>
                  <circle cx="57" cy="48" r="15.5" fill="#D82A5E"/>
                  <path d="M68 42 C87 40 101 52 100 69 C99 84 85 95 69 92 C58 90 50 83 49 74 C48 67 54 62 62 63 C69 64 74 69 75 74 C79 73 83 68 82 61 C81 55 75 52 69 54 Z" fill="#D82A5E"/>
                  <path d="M66 54 C69 57 72 62 70 67" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round"/>
                  <path d="M60 72 C64 76 70 78 75 75" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round"/>
                  <circle cx="62" cy="46" r="1.7" fill="#FFFFFF"/>
                </svg>`
          }
          <div>
            <div style="font-size:${secondaryBrandLine ? '42px' : '32px'}; font-weight:800; letter-spacing:1.5px; line-height:1; color:${accentColor};">${escapeXml(primaryBrandWord)}</div>
            ${
              secondaryBrandLine
                ? `<div style="height:1.5px; background:#64748b; margin:6px 0;"></div>
                   <div style="font-size:20px; font-weight:600; letter-spacing:5.5px; color:#0f172a; line-height:1.2;">${escapeXml(secondaryBrandLine)}</div>`
                : ''
            }
            ${
              activeClinicTagline
                ? `<div style="font-family:Georgia, 'Times New Roman', cursive; font-style:italic; font-size:20px; color:#1e293b; text-align:center; margin-top:3px;">${escapeXml(activeClinicTagline)}</div>`
                : ''
            }
          </div>
        </div>
        <div style="width:100%; line-height:0;">
          <svg width="100%" height="12" viewBox="0 0 800 14" preserveAspectRatio="none" style="display:block;">
            <polygon points="0,0 176,0 162,14 0,14" fill="${accentColor}"/>
            <polygon points="184,0 800,0 800,14 170,14" fill="#D82A5E"/>
          </svg>
        </div>
      `;

    const footerContactItems = [
      activeClinicPhone
        ? `<div style="display:flex; align-items:center; gap:10px;">
            <span style="width:22px; height:22px; border-radius:5px; background:#D82A5E; color:#ffffff; display:inline-flex; align-items:center; justify-content:center; flex-shrink:0;">
              <svg width="12" height="12" fill="currentColor" viewBox="0 0 24 24"><path d="M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.01-.24c1.12.37 2.33.57 3.58.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.61 21 3 13.39 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.46.57 3.58a1 1 0 0 1-.25 1.01l-2.2 2.2z"/></svg>
            </span>
            <span>${escapeXml(activeClinicPhone)}</span>
          </div>`
        : '',
      activeClinicAddress
        ? `<div style="display:flex; align-items:center; gap:10px;">
            <span style="width:22px; height:22px; border-radius:5px; background:#D82A5E; color:#ffffff; display:inline-flex; align-items:center; justify-content:center; flex-shrink:0;">
              <svg width="12" height="12" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z"/></svg>
            </span>
            <span>${escapeXml(activeClinicAddress)}</span>
          </div>`
        : '',
      activeClinicEmail
        ? `<div style="display:flex; align-items:center; gap:10px;">
            <span style="width:22px; height:22px; border-radius:5px; background:#D82A5E; color:#ffffff; display:inline-flex; align-items:center; justify-content:center; flex-shrink:0;">
              <svg width="12" height="12" fill="currentColor" viewBox="0 0 24 24"><path d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4-8 5-8-5V6l8 5 8-5v2z"/></svg>
            </span>
            <span>${escapeXml(activeClinicEmail)}</span>
          </div>`
        : ''
    ]
      .filter(Boolean)
      .join('');

    const footerSectionHtml = clinicSettings.footerBannerUrl
      ? `
        <div style="margin-top:auto; border-top:1px solid #e2e8f0; padding:14px 28px; text-align:center; background:#ffffff;">
          <img src="${clinicSettings.footerBannerUrl}" alt="Invoice Footer" style="max-height:115px; max-width:100%; object-fit:contain; display:block; margin:0 auto;" />
        </div>
      `
      : `
        ${
          footerContactItems
            ? `<div style="margin-top:auto; border-top:1px solid #e2e8f0; padding:16px 32px; background:#ffffff;">
                <div style="display:flex; flex-direction:column; gap:8px; font-size:12.5px; color:#1e293b; font-weight:500;">
                  ${footerContactItems}
                </div>
              </div>`
            : ''
        }
        <div style="width:100%; height:6px; display:flex;">
          <div style="width:22%; background:${accentColor};"></div>
          <div style="flex:1; background:#D82A5E;"></div>
        </div>
      `;

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Receipt - ${escapeXml(inv.invoiceNumber)}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      color: #0f172a;
      background: #f1f5f9;
      padding: 20px;
    }
    .toolbar {
      max-width: 760px;
      margin: 0 auto 14px auto;
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #0f172a;
      color: #fff;
      padding: 10px 16px;
      border-radius: 10px;
      font-size: 13px;
    }
    .toolbar button {
      background: ${accentColor};
      color: #fff;
      border: none;
      padding: 8px 16px;
      border-radius: 8px;
      font-weight: 700;
      cursor: pointer;
      font-size: 13px;
    }
    .receipt-sheet {
      max-width: 760px;
      min-height: 920px;
      margin: 0 auto;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 14px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    @media print {
      body { background: #ffffff; padding: 0; }
      .toolbar { display: none !important; }
      .receipt-sheet { border: none; border-radius: 0; max-width: 100%; min-height: 98vh; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <span>Scan Invoice Receipt: <strong>${escapeXml(inv.invoiceNumber)}</strong></span>
    <button onclick="window.print()">Print Receipt</button>
  </div>

  <div class="receipt-sheet">
    <div>
      ${headerSectionHtml}

      <div style="padding:24px 32px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:18px;">
          <span style="display:inline-block; padding:5px 12px; border-radius:999px; background:${accentBadgeBg}; color:${accentColor}; font-size:11px; font-weight:800; letter-spacing:1.2px; text-transform:uppercase;">
            Scan Invoice / Payment Receipt
          </span>
          <span style="font-size:12px; color:#64748b; font-weight:500;">
            Status: <strong style="color:#047857;">PAID (${escapeXml(inv.paymentMode)})</strong>
          </span>
        </div>

        <div style="display:flex; justify-content:space-between; background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:14px 16px; margin-bottom:22px; font-size:12.5px; line-height:1.7;">
          <div>
            <div><span style="color:#64748b; display:inline-block; min-width:100px;">Patient Name:</span> <strong style="color:#0f172a; font-size:13.5px;">${escapeXml(inv.patientName)}</strong></div>
            <div><span style="color:#64748b; display:inline-block; min-width:100px;">Age / Mobile:</span> <strong>${escapeXml(inv.age)} Yrs &bull; ${escapeXml(inv.phone)}</strong></div>
            <div><span style="color:#64748b; display:inline-block; min-width:100px;">Patient ID:</span> <strong style="color:${accentColor}; background:${accentBadgeBg}; padding:1px 6px; border-radius:4px; font-family:monospace;">${escapeXml(inv.patientId)}</strong></div>
          </div>
          <div style="text-align:right;">
            <div><span style="color:#64748b;">Invoice No:</span> <strong style="font-family:monospace; color:#0f172a;">${escapeXml(inv.invoiceNumber)}</strong></div>
            <div><span style="color:#64748b;">Invoice Date:</span> <strong>${escapeXml(formatDisplayDate(inv.invoiceDate))}</strong></div>
            <div><span style="color:#64748b;">Referring Doctor:</span> <strong>${escapeXml(inv.referringDoctor || 'Self')}</strong></div>
          </div>
        </div>

        <div style="overflow:hidden; border-radius:12px; border:1px solid #e2e8f0; margin-bottom:22px;">
          <table style="width:100%; border-collapse:collapse; font-size:13px;">
            <thead>
              <tr style="background:${accentColor}; color:#ffffff; font-size:11px; text-transform:uppercase; letter-spacing:0.8px;">
                <th style="padding:11px 16px; text-align:left; width:48px; font-weight:700;">#</th>
                <th style="padding:11px 16px; text-align:left; font-weight:700;">Ultrasound / Scan Procedure</th>
                <th style="padding:11px 16px; text-align:right; width:140px; font-weight:700;">Amount (₹)</th>
              </tr>
            </thead>
            <tbody>
              ${scanRows}
            </tbody>
          </table>
        </div>

        <div style="display:flex; justify-content:flex-end; margin-bottom:32px;">
          <div style="width:275px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; overflow:hidden; font-size:13px;">
            <div style="padding:9px 14px; display:flex; justify-content:space-between; color:#475569; border-bottom:1px solid #e2e8f0;">
              <span>Sub Total</span>
              <span style="font-weight:600; color:#0f172a;">${formatINR(inv.subTotal)}</span>
            </div>
            ${discountRow}
            <div style="padding:11px 14px; display:flex; justify-content:space-between; align-items:center; background:${accentSoftBg}; color:${accentColor}; font-weight:800; font-size:15px;">
              <span>Net Paid (${escapeXml(inv.paymentMode)})</span>
              <span>${formatINR(inv.netAmount)}</span>
            </div>
          </div>
        </div>

        <div style="border-top:1px dashed #cbd5e1; padding-top:56px; display:flex; justify-content:flex-end;">
          <div style="text-align:right;">
            <div style="width:170px; border-bottom:1px solid #94a3b8; margin-bottom:5px; margin-left:auto;"></div>
            <div style="font-weight:700; color:#1e293b; font-size:12px;">Authorized Signatory</div>
            <div style="font-size:10.5px; color:#64748b;">For ${escapeXml(signatoryClinicLabel)}</div>
          </div>
        </div>
      </div>
    </div>

    <div>
      ${footerSectionHtml}
    </div>
  </div>

  ${
    autoTriggerPrint
      ? `<script>
          window.onload = function() {
            setTimeout(function() { window.print(); }, 250);
          };
        </script>`
      : ''
  }
</body>
</html>`;
  };

  const handleDownloadReceiptFile = (inv) => {
    if (!inv) return;
    const htmlContent = buildPrintableReceiptHTML(inv, false);
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Receipt_${inv.invoiceNumber}.html`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Downloaded printable receipt for ${inv.invoiceNumber}`);
  };

  const handlePrintReceipt = () => {
    if (!printInvoice) return;
    const htmlContent = buildPrintableReceiptHTML(printInvoice, true);
    const printWin = window.open('', '_blank', 'width=820,height=780');
    if (printWin) {
      printWin.document.open();
      printWin.document.write(htmlContent);
      printWin.document.close();
      printWin.focus();
    } else {
      handleDownloadReceiptFile(printInvoice);
      showToast('Pop-up blocked by browser — downloaded printable receipt file instead.', 'error');
    }
  };

  const handleSendWhatsAppReceipt = (inv) => {
    if (!inv) return;
    const digitsOnly = String(inv.phone || '').replace(/\D/g, '');
    if (digitsOnly.length < 10) {
      showToast('Valid 10-digit patient mobile number is required for WhatsApp.', 'error');
      return;
    }
    const waPhone = digitsOnly.length === 10 ? `91${digitsOnly}` : digitsOnly;

    const scansListText = (inv.scans || [])
      .map((s, idx) => `${idx + 1}. ${s.name} - ${formatINR(s.price)}`)
      .join('\n');

    const lines = [
      `*${activeClinicName.toUpperCase()}*`,
      ...(activeClinicTagline ? [`_${activeClinicTagline}_`] : []),
      '--------------------------------',
      '*SCAN INVOICE / PAYMENT RECEIPT*',
      `Invoice No: *${inv.invoiceNumber}*`,
      `Date: ${formatDisplayDate(inv.invoiceDate)}`,
      `Patient: *${inv.patientName}* (${inv.age} Yrs)`,
      `Patient ID: ${inv.patientId}`,
      `Ref. Doctor: ${inv.referringDoctor || 'Self'}`,
      '--------------------------------',
      '*Scans Performed:*',
      scansListText,
      '--------------------------------',
      `Sub Total: ${formatINR(inv.subTotal)}`,
      ...(Number(inv.discount) > 0 ? [`Discount: -${formatINR(inv.discount)}`] : []),
      `*Net Paid (${inv.paymentMode}): ${formatINR(inv.netAmount)}*`,
      'Status: PAID',
      '--------------------------------',
      ...(activeClinicAddress ? [activeClinicAddress] : []),
      ...(activeClinicPhone ? [`Ph: ${activeClinicPhone}`] : [])
    ];

    const waUrl = `https://wa.me/${waPhone}?text=${encodeURIComponent(lines.join('\n'))}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
    showToast(`Opening WhatsApp to send receipt to ${inv.patientName}...`);
  };

  // ==========================================
  // DOCTOR DASHBOARD FILTERING & ANALYTICS
  // ==========================================
  const filteredInvoices = useMemo(() => {
    const todayStr = getTodayISO();
    const weekMondayStr = getCurrentWeekMondayISO();
    const monthStartStr = `${todayStr.slice(0, 7)}-01`;

    return invoices.filter((inv) => {
      const d = inv.invoiceDate || '';
      if (dateFilter === 'today' && d !== todayStr) return false;
      if (dateFilter === 'week' && (d < weekMondayStr || d > todayStr)) return false;
      if (dateFilter === 'month' && (d < monthStartStr || d > todayStr)) return false;
      if (dateFilter === 'custom') {
        if (customFrom && d < customFrom) return false;
        if (customTo && d > customTo) return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = inv.patientName?.toLowerCase().includes(q);
        const matchPhone = inv.phone?.includes(q);
        const matchInv = inv.invoiceNumber?.toLowerCase().includes(q);
        const matchPid = inv.patientId?.toLowerCase().includes(q);
        const matchScan = inv.scans?.some((s) => s.name.toLowerCase().includes(q));
        if (!matchName && !matchPhone && !matchInv && !matchPid && !matchScan) return false;
      }

      return true;
    });
  }, [invoices, dateFilter, customFrom, customTo, searchQuery]);

  const dashboardMetrics = useMemo(() => {
    let totalRevenue = 0;
    let totalScansCount = 0;
    const uniquePatientSet = new Set();
    const paymentBreakdown = { UPI: 0, Cash: 0, Card: 0 };
    const scanTypeStats = {};

    filteredInvoices.forEach((inv) => {
      const amt = Number(inv.netAmount) || 0;
      totalRevenue += amt;
      if (inv.patientId) uniquePatientSet.add(inv.patientId);

      const mode = inv.paymentMode || 'UPI';
      paymentBreakdown[mode] = (paymentBreakdown[mode] || 0) + amt;

      if (Array.isArray(inv.scans) && inv.scans.length > 0) {
        const invSubTotal =
          Number(inv.subTotal) ||
          inv.scans.reduce((sum, s) => sum + (Number(s.price) || 0), 0);

        inv.scans.forEach((scan) => {
          totalScansCount += 1;
          const scanPrice = Number(scan.price) || 0;
          const scanRevenueShare =
            invSubTotal > 0 ? (scanPrice / invSubTotal) * amt : amt / inv.scans.length;

          if (!scanTypeStats[scan.name]) {
            scanTypeStats[scan.name] = { count: 0, revenue: 0 };
          }
          scanTypeStats[scan.name].count += 1;
          scanTypeStats[scan.name].revenue += scanRevenueShare;
        });
      }
    });

    const sortedScanTypes = Object.entries(scanTypeStats)
      .map(([name, stat]) => ({
        name,
        count: stat.count,
        revenue: Math.round(stat.revenue)
      }))
      .sort((a, b) => b.count - a.count || b.revenue - a.revenue);

    return {
      totalRevenue,
      totalInvoices: filteredInvoices.length,
      totalScansCount,
      uniquePatientsCount: uniquePatientSet.size,
      paymentBreakdown,
      sortedScanTypes
    };
  }, [filteredInvoices]);

  const handleExportExcel = () => {
    if (!isDoctorMode) return;
    if (filteredInvoices.length === 0) {
      showToast('No records to export for the selected date range.', 'error');
      return;
    }

    const invoiceHeaders = [
      'Invoice Number',
      'Invoice Date',
      'Unique Patient ID',
      'Patient Name',
      'Age',
      'Phone Number',
      'Scanning Types',
      'Scan Count',
      'Sub Total (INR)',
      'Discount (INR)',
      'Net Amount (INR)',
      'Payment Mode',
      'Status',
      'Referring Doctor',
      'Notes'
    ];

    const invoiceRows = filteredInvoices.map((inv) => {
      let statusLabel = 'Finalized';
      if (inv.editRequest?.status === 'pending') {
        statusLabel = 'Edit Pending Approval';
      } else if (inv.lastEditDecision?.status === 'approved') {
        statusLabel = `Edit Approved (${formatDateTime(inv.lastEditDecision.decidedAt)})`;
      } else if (inv.lastEditDecision?.status === 'rejected') {
        statusLabel = `Edit Rejected (${formatDateTime(inv.lastEditDecision.decidedAt)})`;
      } else if (inv.lastEditDecision?.status === 'doctor_edited') {
        statusLabel = `Edited by Doctor (${formatDateTime(inv.lastEditDecision.decidedAt)})`;
      }

      return [
        inv.invoiceNumber || '',
        formatDisplayDate(inv.invoiceDate),
        inv.patientId || '',
        inv.patientName || '',
        Number(inv.age) || 0,
        String(inv.phone || ''),
        (inv.scans || []).map((s) => s.name).join(' + '),
        (inv.scans || []).length,
        Number(inv.subTotal) || 0,
        Number(inv.discount) || 0,
        Number(inv.netAmount) || 0,
        inv.paymentMode || 'UPI',
        statusLabel,
        inv.referringDoctor || 'Self',
        inv.notes || ''
      ];
    });

    const summaryHeaders = [
      'Scanning Type',
      'Scans Performed',
      'Scan Share (%)',
      'Revenue (INR)',
      'Revenue Share (%)'
    ];

    const summaryRows = dashboardMetrics.sortedScanTypes.map((item) => {
      const countPct = Math.round(
        (item.count / Math.max(1, dashboardMetrics.totalScansCount)) * 100
      );
      const revPct =
        dashboardMetrics.totalRevenue > 0
          ? Math.round((item.revenue / dashboardMetrics.totalRevenue) * 100)
          : 0;
      return [item.name, item.count, `${countPct}%`, item.revenue, `${revPct}%`];
    });

    const blob = generateXlsxBlob([
      {
        name: 'Invoices',
        headers: invoiceHeaders,
        rows: invoiceRows,
        colWidths: [18, 14, 16, 22, 8, 15, 36, 12, 16, 14, 16, 14, 28, 18, 24]
      },
      {
        name: 'Scan Summary',
        headers: summaryHeaders,
        rows: summaryRows,
        colWidths: [34, 18, 16, 18, 18]
      }
    ]);

    const downloadDateStr = formatDisplayDate(getTodayISO());
    let reportPeriodLabel = 'All_Time';
    if (dateFilter === 'today') {
      reportPeriodLabel = 'Today';
    } else if (dateFilter === 'week') {
      reportPeriodLabel = 'This_Week';
    } else if (dateFilter === 'month') {
      reportPeriodLabel = 'This_Month';
    } else if (dateFilter === 'custom') {
      const fromStr = formatDisplayDate(customFrom || getTodayISO());
      const toStr = formatDisplayDate(customTo || getTodayISO());
      reportPeriodLabel = `Custom_${fromStr}_to_${toStr}`;
    }
    const clinicFilePrefix = toSafeFilePrefix(toTitleCase(activeClinicName));
    const standardFileName = `${clinicFilePrefix}_Report_${reportPeriodLabel}_${downloadDateStr}.xlsx`;

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', standardFileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Exported ${filteredInvoices.length} records to Excel (.xlsx)!`);
  };

  // ==========================================
  // SAVE CLINIC SETTINGS & DOCTOR PIN (DOCTOR ONLY)
  // ==========================================
  const handleSaveClinicSettings = async (e) => {
    e.preventDefault();
    if (!isDoctorMode || !settingsDraft) return;
    const cleanedPin = String(settingsDraft.doctorPin || '').replace(/\D/g, '');
    if (cleanedPin.length < 4) {
      showToast('Doctor PIN must be at least 4 digits.', 'error');
      return;
    }
    const normalizedTitle =
      (settingsDraft.headerTitle || settingsDraft.clinicName || 'Clinic Diagnostics').trim();
    const updatedSettings = {
      ...clinicSettings,
      ...settingsDraft,
      doctorPin: cleanedPin,
      headerTitle: normalizedTitle,
      clinicName: normalizedTitle.toUpperCase()
    };
    try {
      await persistClinicBranding(updatedSettings);
      setShowSettingsModal(false);
      showToast('Clinic settings & Doctor PIN updated!');
    } catch (err) {
      console.error('Settings save error:', err);
      showToast('Failed to save settings.', 'error');
    }
  };

  // ==========================================
  // RENDER UI
  // ==========================================
  if (!authChecked) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3 text-slate-600">
          <div className="w-11 h-11 rounded-xl bg-teal-600 flex items-center justify-center text-white shadow-sm animate-pulse">
            <Activity className="w-6 h-6" />
          </div>
          <p className="text-sm font-semibold">Loading Clinic Portal...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 font-sans">
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
          <div className="px-6 pt-7 pb-5 bg-slate-900 text-white text-center">
            <div className="flex justify-center mb-3">
              {clinicSettings.logoUrl ? (
                <img
                  src={clinicSettings.logoUrl}
                  alt="Clinic Logo"
                  className="w-14 h-14 rounded-2xl object-contain bg-white p-1 shadow-md"
                />
              ) : (
                <div className="w-14 h-14 rounded-2xl bg-teal-600 flex items-center justify-center text-white shadow-md">
                  <Activity className="w-8 h-8" />
                </div>
              )}
            </div>
            <h1 className="text-xl font-bold tracking-tight">
              {clinicSettings.headerTitle || toTitleCase(activeClinicName)}
            </h1>
            <p className="text-xs text-slate-300 mt-1">
              Authorized Clinic Staff Portal
            </p>
          </div>

          <form onSubmit={handleClinicSignIn} className="p-6 space-y-4">
            {idleLockMessage && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium flex items-start gap-2">
                <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>{idleLockMessage}</span>
              </div>
            )}

            {loginError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{loginError}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Staff Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  autoFocus
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="reception@clinic.com"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showLoginPassword ? 'text' : 'password'}
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter staff password"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  title={showLoginPassword ? 'Hide password' : 'Show password'}
                >
                  {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full py-3 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm shadow-sm transition disabled:opacity-60"
            >
              {isLoggingIn ? 'Signing In...' : 'Sign In to Clinic Desk'}
            </button>

            {!hasFirebaseConfig && (
              <button
                type="button"
                onClick={() => {
                  setIsLocalAuthenticated(true);
                  setIdleLockMessage('');
                  lastActivityRef.current = Date.now();
                }}
                className="w-full py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition"
              >
                Continue in Local Preview Mode
              </button>
            )}

            <div className="pt-2 border-t border-slate-100 flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
              <ShieldCheck className="w-3.5 h-3.5 text-teal-600 shrink-0" />
              <span>Protected clinic access • Auto-locks after 5 mins of inactivity</span>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans pb-20 md:pb-10">
      {/* ==========================================
          TOP NAVIGATION HEADER
      ========================================== */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-xs no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {/* Clinic Logo (Doctor-Only Edit Overlay) */}
            <div className="relative group shrink-0">
              {clinicSettings.logoUrl ? (
                <img
                  src={clinicSettings.logoUrl}
                  alt="Clinic Logo"
                  className="w-10 h-10 rounded-xl object-contain bg-white border border-slate-200 shadow-sm p-0.5"
                />
              ) : (
                <div className="w-10 h-10 rounded-xl bg-teal-600 flex items-center justify-center text-white shadow-sm">
                  <Activity className="w-6 h-6" />
                </div>
              )}

              {isDoctorMode && (
                <>
                  <input
                    ref={logoFileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => logoFileInputRef.current?.click()}
                    className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center shadow-md border border-white transition"
                    title="Upload Custom Clinic Logo"
                  >
                    <Camera className="w-3 h-3" />
                  </button>
                </>
              )}
            </div>

            <div className="min-w-0">
              {isDoctorMode && isEditingHeaderTitle ? (
                <form onSubmit={handleSaveHeaderTitleInline} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    autoFocus
                    value={headerTitleDraft}
                    onChange={(e) => setHeaderTitleDraft(e.target.value)}
                    placeholder="Enter clinic name"
                    className="px-2.5 py-1 rounded-lg border border-indigo-400 text-sm font-bold text-slate-900 focus:ring-2 focus:ring-indigo-500 outline-none w-48 sm:w-64"
                  />
                  <button
                    type="submit"
                    className="p-1.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"
                    title="Save Clinic Name"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditingHeaderTitle(false)}
                    className="p-1.5 rounded-lg bg-slate-200 text-slate-700 hover:bg-slate-300"
                    title="Cancel"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </form>
              ) : (
                <div className="flex items-center gap-1.5">
                  <h1 className="text-base sm:text-lg font-bold text-slate-900 leading-tight truncate">
                    {clinicSettings.headerTitle || toTitleCase(activeClinicName)}
                  </h1>
                  {isDoctorMode && (
                    <button
                      type="button"
                      onClick={() => {
                        setHeaderTitleDraft(
                          clinicSettings.headerTitle || toTitleCase(activeClinicName)
                        );
                        setIsEditingHeaderTitle(true);
                      }}
                      className="p-1 rounded-md text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition shrink-0"
                      title="Edit Clinic Display Name"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}

              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isCloudConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                    }`}
                  />
                  {isCloudConnected ? 'Cloud Synced' : 'Local Mode'}
                </span>
                <span>•</span>
                <span
                  className={`font-semibold ${
                    isDoctorMode ? 'text-indigo-600' : 'text-slate-600'
                  }`}
                >
                  {isDoctorMode ? 'Doctor Admin' : 'Reception Desk'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleOpenDoctorLogin}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition shadow-xs ${
                isDoctorMode
                  ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                  : 'bg-slate-900 text-white hover:bg-slate-800'
              }`}
              title={
                isDoctorMode
                  ? 'Exit Doctor View and return to Reception Desk'
                  : 'Unlock Doctor Reports, Approvals & Scan Catalog'
              }
            >
              {isDoctorMode ? (
                <>
                  <LogOut className="w-3.5 h-3.5 text-indigo-200" />
                  <span>Exit Doctor View</span>
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5 text-amber-400" />
                  <span>Doctor Login</span>
                </>
              )}
            </button>

            {isDoctorMode && (
              <button
                onClick={handleOpenSettingsModal}
                className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 border border-slate-200 transition"
                title="Clinic Header, Logo & Doctor PIN Settings"
              >
                <Settings className="w-5 h-5" />
              </button>
            )}

            <button
              onClick={() => handleClinicSignOut()}
              className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 transition"
              title="Sign Out of Clinic Portal"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tab Bar — Shown Only in Doctor View */}
        {isDoctorMode && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 border-t border-slate-100 bg-slate-50/70 overflow-x-auto">
            <nav className="flex space-x-1 sm:space-x-3 py-2 min-w-max">
              <button
                onClick={() => handleTabClick('billing')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition ${
                  activeTab === 'billing'
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-white hover:text-slate-900'
                }`}
              >
                <FilePlus2 className="w-4 h-4" />
                <span>New Scan Invoice</span>
              </button>

              <button
                onClick={() => handleTabClick('scans')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition ${
                  activeTab === 'scans'
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-white hover:text-slate-900'
                }`}
              >
                <ListPlus className="w-4 h-4" />
                <span>Preset Scan List</span>
              </button>

              <button
                onClick={() => handleTabClick('dashboard')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition ${
                  activeTab === 'dashboard'
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-white hover:text-slate-900'
                }`}
              >
                <BarChart3 className="w-4 h-4" />
                <span>Dashboard</span>
              </button>

              <button
                onClick={() => handleTabClick('approvals')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition ${
                  activeTab === 'approvals'
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-white hover:text-slate-900'
                }`}
              >
                <CheckSquare className="w-4 h-4" />
                <span>
                  {pendingApprovalsCount > 0
                    ? `Approvals (${pendingApprovalsCount})`
                    : 'Approvals'}
                </span>
              </button>

              <button
                onClick={() => handleTabClick('patients')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition ${
                  activeTab === 'patients'
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-white hover:text-slate-900'
                }`}
              >
                <Users className="w-4 h-4" />
                <span>Patients ({uniquePatients.length})</span>
              </button>
            </nav>
          </div>
        )}
      </header>

      {/* TOAST NOTIFICATION */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 no-print">
          <div
            className={`flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg text-sm font-medium border ${
              toast.type === 'error'
                ? 'bg-rose-600 text-white border-rose-700'
                : 'bg-slate-900 text-white border-slate-800'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {/* ==========================================
          MAIN CONTENT AREA
      ========================================== */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 no-print">
        {/* ====================================================
            TAB 1: NEW SCAN INVOICE (RECEPTIONIST & DOCTOR)
        ==================================================== */}
        {activeTab === 'billing' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* LEFT COLUMN: PATIENT DETAILS & SCAN SELECTION */}
              <div className="lg:col-span-7 space-y-6">
                <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-5 border-b border-slate-100">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">Patient & Visit Details</h2>
                      <p className="text-xs text-slate-500">
                        Start with mobile number to auto-fill returning patients
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-md bg-teal-50 text-teal-800 border border-teal-200 text-xs font-mono font-bold">
                        {nextPatientId}
                      </span>
                      <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-800 border border-slate-200 text-xs font-mono font-bold">
                        {nextInvoiceNumber}
                      </span>
                    </div>
                  </div>

                  {selectedPatientId && (
                    <div className="mb-4 px-3 py-2 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-between text-xs">
                      <span className="text-teal-900 font-medium">
                        Linked to Existing Patient ID: <strong>{selectedPatientId}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedPatientId('')}
                        className="text-teal-700 hover:text-teal-950 font-semibold underline"
                      >
                        Treat as New Patient
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                    {/* 1. PHONE NUMBER FIRST WITH AUTO-SUGGESTION DROPDOWN */}
                    <div className="sm:col-span-5 relative">
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-semibold text-slate-700">
                          Phone Number <span className="text-rose-500">*</span>
                        </label>
                        <span
                          className={`text-[11px] font-mono font-semibold ${
                            phone.length === 10 ? 'text-emerald-600' : 'text-slate-400'
                          }`}
                        >
                          {phone.length}/10 digits
                        </span>
                      </div>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        value={phone}
                        onFocus={() => setShowPhoneSuggestions(true)}
                        onChange={(e) => {
                          const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 10);
                          setPhone(digitsOnly);
                          setShowPhoneSuggestions(true);
                          if (selectedPatientId) setSelectedPatientId('');
                          if (digitsOnly.length === 10) {
                            setPhoneError('');
                          }
                        }}
                        onBlur={() => {
                          setTimeout(() => setShowPhoneSuggestions(false), 180);
                          if (phone.length > 0 && phone.length < 10) {
                            setPhoneError('Phone number must be 10 digits.');
                          }
                        }}
                        placeholder="9820112233"
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none transition ${
                          phoneError
                            ? 'border-rose-500 focus:ring-2 focus:ring-rose-500 bg-rose-50/30'
                            : 'border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500'
                        }`}
                      />

                      {/* Live Phone Number Suggestion Dropdown */}
                      {showPhoneSuggestions && phoneMatchingPatients.length > 0 && (
                        <div className="absolute left-0 right-0 top-full mt-1.5 z-30 bg-white rounded-xl border border-teal-200 shadow-xl overflow-hidden">
                          <div className="px-3 py-1.5 bg-teal-50 border-b border-teal-100 text-[10px] font-bold uppercase tracking-wider text-teal-800 flex items-center gap-1">
                            <UserCheck className="w-3.5 h-3.5" />
                            Existing Patients Found (Tap to fill)
                          </div>
                          <div className="divide-y divide-slate-100 max-h-52 overflow-y-auto">
                            {phoneMatchingPatients.map((p) => (
                              <button
                                key={p.patientId}
                                type="button"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  handleSelectReturningPatient(p);
                                }}
                                className="w-full px-3 py-2.5 text-left hover:bg-teal-50/70 transition flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-slate-900 truncate">
                                    {p.patientName}{' '}
                                    <span className="font-normal text-slate-500">({p.age}y)</span>
                                  </div>
                                  <div className="text-[11px] font-mono text-slate-600">
                                    {p.phone}
                                  </div>
                                </div>
                                <span className="px-2 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200 font-mono text-[10px] font-bold shrink-0">
                                  {p.patientId}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {phoneError && (
                        <p className="mt-1 text-[11px] font-medium text-rose-600 flex items-center gap-1">
                          <AlertCircle className="w-3 h-3 shrink-0" />
                          {phoneError}
                        </p>
                      )}
                    </div>

                    {/* 2. PATIENT FULL NAME */}
                    <div className="sm:col-span-5">
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Patient Full Name <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={patientName}
                        onChange={(e) => setPatientName(e.target.value)}
                        placeholder="e.g., Priya Sharma"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 text-sm outline-none"
                      />
                    </div>

                    {/* 3. AGE */}
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Age <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="110"
                        value={age}
                        onChange={(e) => setAge(e.target.value)}
                        placeholder="28"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 text-sm outline-none"
                      />
                    </div>

                    <div className="sm:col-span-4">
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Scan / Invoice Date
                      </label>
                      <input
                        type="date"
                        value={invoiceDate}
                        onChange={(e) => setInvoiceDate(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 text-sm outline-none"
                      />
                    </div>

                    <div className="sm:col-span-4">
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Referring Doctor
                      </label>
                      <input
                        type="text"
                        value={referringDoctor}
                        onChange={(e) => setReferringDoctor(e.target.value)}
                        placeholder="Dr. Name or Self"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 text-sm outline-none"
                      />
                    </div>

                    <div className="sm:col-span-4">
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Clinical / Scan Notes
                      </label>
                      <input
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Optional remarks"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 text-sm outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* SCAN TYPE SELECTOR */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">Select Scanning Type</h2>
                      <p className="text-xs text-slate-500">
                        Tap one or more ultrasound scans from the approved clinic rate card
                      </p>
                    </div>
                    {isDoctorMode && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('scans')}
                        className="text-xs font-bold text-indigo-600 hover:text-indigo-800 underline"
                      >
                        + Manage Preset List
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {scanCatalog.map((scan) => {
                      const isSelected = selectedScans.some((s) => s.id === scan.id);
                      return (
                        <button
                          key={scan.id}
                          type="button"
                          onClick={() => toggleScanSelection(scan)}
                          className={`flex items-center justify-between p-3 rounded-xl border text-left transition ${
                            isSelected
                              ? 'bg-teal-600 text-white border-teal-700 shadow-xs'
                              : 'bg-slate-50/70 hover:bg-slate-100 text-slate-800 border-slate-200'
                          }`}
                        >
                          <div className="pr-2">
                            <div className="text-xs font-bold leading-snug">{scan.name}</div>
                          </div>
                          <div
                            className={`text-xs font-extrabold px-2 py-1 rounded-lg shrink-0 ${
                              isSelected
                                ? 'bg-teal-700 text-white'
                                : 'bg-white text-slate-800 border border-slate-200'
                            }`}
                          >
                            {formatINR(scan.price)}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {isDoctorMode && (
                    <div className="mt-5 pt-4 border-t border-slate-100">
                      <label className="block text-xs font-semibold text-indigo-700 mb-2">
                        Add Ad-Hoc / Custom Scan to This Invoice (Doctor Only)
                      </label>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={customScanName}
                          onChange={(e) => setCustomScanName(e.target.value)}
                          placeholder="Custom scan description..."
                          className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:border-teal-500"
                        />
                        <input
                          type="number"
                          value={customScanPrice}
                          onChange={(e) => setCustomScanPrice(e.target.value)}
                          placeholder="Rate (₹)"
                          className="w-full sm:w-32 px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:border-teal-500"
                        />
                        <button
                          type="button"
                          onClick={handleAddCustomScanToBill}
                          className="inline-flex items-center justify-center gap-1 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-sm font-semibold transition"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Add</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* RIGHT COLUMN: LIVE INVOICE SUMMARY & CHECKOUT */}
              <div className="lg:col-span-5">
                <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 sticky top-32">
                  <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">Invoice Summary</h2>
                      <p className="text-xs text-slate-500">
                        {patientName ? `${patientName} (${nextPatientId})` : 'Select scans to calculate bill'}
                      </p>
                    </div>
                    <FileText className="w-5 h-5 text-teal-600" />
                  </div>

                  {selectedScans.length === 0 ? (
                    <div className="py-10 text-center border-2 border-dashed border-slate-200 rounded-xl bg-slate-50/50 mb-5">
                      <p className="text-sm font-medium text-slate-500">No scans selected yet</p>
                      <p className="text-xs text-slate-400 mt-1">
                        Click any scan card on the left to add it to this bill
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5 mb-5 max-h-64 overflow-y-auto pr-1">
                      {selectedScans.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200"
                        >
                          <span className="text-xs font-semibold text-slate-800 flex-1 leading-snug">
                            {item.name}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {isDoctorMode ? (
                              <>
                                <span className="text-xs text-slate-400">₹</span>
                                <input
                                  type="number"
                                  value={item.price}
                                  onChange={(e) => updateLineItemPrice(item.id, e.target.value)}
                                  className="w-20 px-2 py-1 text-right text-xs font-bold bg-white border border-slate-300 rounded-lg"
                                />
                              </>
                            ) : (
                              <span className="px-2.5 py-1 text-xs font-extrabold text-slate-800 bg-white border border-slate-200 rounded-lg">
                                {formatINR(item.price)}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => removeLineItem(item.id)}
                              className="p-1 text-slate-400 hover:text-rose-600 rounded-md"
                              title="Remove scan"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="space-y-3 pt-3 border-t border-slate-100 text-sm">
                    <div className="flex justify-between text-slate-600">
                      <span>Sub Total ({selectedScans.length} scans)</span>
                      <span className="font-semibold">{formatINR(subTotal)}</span>
                    </div>

                    <div className="flex items-center justify-between text-slate-600">
                      <span>Discount (₹)</span>
                      <input
                        type="number"
                        min="0"
                        value={discount}
                        onChange={(e) => setDiscount(e.target.value)}
                        className="w-24 px-2.5 py-1 text-right text-sm font-semibold border border-slate-300 rounded-lg outline-none focus:border-teal-500"
                      />
                    </div>

                    <div className="pt-2">
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Payment Mode
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        {['UPI', 'Cash', 'Card'].map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => setPaymentMode(mode)}
                            className={`py-2 rounded-xl text-xs font-bold border transition ${
                              paymentMode === mode
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            {mode}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-between mt-4">
                      <span className="text-sm font-bold text-teal-950">Net Payable Amount</span>
                      <span className="text-2xl font-extrabold text-teal-700">
                        {formatINR(netPayable)}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-5">
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleSaveInvoice(false)}
                      className="w-full py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-sm transition disabled:opacity-50"
                    >
                      Save Invoice
                    </button>
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleSaveInvoice(true)}
                      className="w-full py-3 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition disabled:opacity-50"
                    >
                      <Printer className="w-4 h-4" />
                      <span>Save & Print Receipt</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => handleSaveInvoice('whatsapp')}
                    className="w-full mt-2.5 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-xs transition disabled:opacity-50"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Save & Send on WhatsApp</span>
                  </button>
                </div>
              </div>
            </div>

            {/* TODAY'S SAVED INVOICES QUEUE */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Today's Saved Invoices ({todaysInvoices.length})
                  </h3>
                  <p className="text-xs text-slate-500">
                    Reprint receipts anytime or request a Doctor-approved edit if a correction is needed
                  </p>
                </div>
              </div>

              {todaysInvoices.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-400">
                  No invoices saved today yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="py-3 px-4">Invoice & ID</th>
                        <th className="py-3 px-4">Patient</th>
                        <th className="py-3 px-4">Scans</th>
                        <th className="py-3 px-4 text-right">Amount</th>
                        <th className="py-3 px-4 text-center">Status</th>
                        <th className="py-3 px-4 text-center">Receipt & Edit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {todaysInvoices.map((inv) => {
                        const hasPendingEdit = inv.editRequest && inv.editRequest.status === 'pending';
                        return (
                          <tr key={inv.id} className="hover:bg-slate-50/80">
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="font-mono font-bold text-xs text-slate-900">
                                {inv.invoiceNumber}
                              </div>
                              <div className="font-mono text-[11px] text-teal-700 font-semibold">
                                {inv.patientId}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-bold text-slate-900">{inv.patientName}</div>
                              <div className="text-xs text-slate-500">
                                {inv.age} yrs • {inv.phone}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex flex-wrap gap-1">
                                {(inv.scans || []).map((s, i) => (
                                  <span
                                    key={i}
                                    className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-medium"
                                  >
                                    {s.name}
                                  </span>
                                ))}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-right font-extrabold text-slate-900 whitespace-nowrap">
                              {formatINR(inv.netAmount)}
                              <div className="text-[11px] font-normal text-slate-500">
                                {inv.paymentMode}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-center whitespace-nowrap">
                              {hasPendingEdit ? (
                                <div className="inline-flex flex-col items-center">
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold">
                                    <Clock className="w-3.5 h-3.5" />
                                    Edit Pending Approval
                                  </span>
                                  {inv.editRequest?.requestedAt && (
                                    <span className="text-[10px] text-slate-500 mt-0.5">
                                      {formatDateTime(inv.editRequest.requestedAt)}
                                    </span>
                                  )}
                                </div>
                              ) : inv.lastEditDecision?.status === 'approved' ? (
                                <div className="inline-flex flex-col items-center">
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    Edit Approved
                                  </span>
                                  <span className="text-[10px] text-slate-500 mt-0.5">
                                    {formatDateTime(inv.lastEditDecision.decidedAt)}
                                  </span>
                                </div>
                              ) : inv.lastEditDecision?.status === 'rejected' ? (
                                <div className="inline-flex flex-col items-center">
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold">
                                    <AlertCircle className="w-3.5 h-3.5" />
                                    Edit Rejected
                                  </span>
                                  <span className="text-[10px] text-slate-500 mt-0.5">
                                    {formatDateTime(inv.lastEditDecision.decidedAt)}
                                  </span>
                                </div>
                              ) : inv.lastEditDecision?.status === 'doctor_edited' ? (
                                <div className="inline-flex flex-col items-center">
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-bold">
                                    <Edit3 className="w-3.5 h-3.5" />
                                    Edited by Doctor
                                  </span>
                                  <span className="text-[10px] text-slate-500 mt-0.5">
                                    {formatDateTime(inv.lastEditDecision.decidedAt)}
                                  </span>
                                </div>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Finalized
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-center whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setPrintInvoice(inv)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-50 text-teal-800 hover:bg-teal-100 border border-teal-200 text-xs font-bold transition"
                                >
                                  <Printer className="w-3.5 h-3.5" />
                                  <span>Print</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSendWhatsAppReceipt(inv)}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200 text-xs font-bold transition"
                                  title="Send receipt copy to patient on WhatsApp"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                  <span>WhatsApp</span>
                                </button>
                                {!isDoctorMode && (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenRequestEdit(inv)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200 text-xs font-bold transition"
                                    title="Request Doctor approval to edit this saved invoice"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                    <span>{hasPendingEdit ? 'Update Request' : 'Request Edit'}</span>
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ====================================================
            TAB 2: PRESET SCAN LIST MANAGER (DOCTOR ONLY)
        ==================================================== */}
        {activeTab === 'scans' && isDoctorMode && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-5 border-b border-slate-100">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Add New Scan to Preset Rate Card
                  </h2>
                  <p className="text-xs text-slate-500">
                    Scans added here appear immediately on the Receptionist billing screen with fixed rates
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-bold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Doctor Admin Control
                </span>
              </div>

              <form onSubmit={handleAddCatalogScan} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-6">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Scan Procedure Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={newScanName}
                    onChange={(e) => setNewScanName(e.target.value)}
                    placeholder="e.g., Fetal Echocardiography"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:border-teal-500"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Standard Rate (₹) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={newScanPrice}
                    onChange={(e) => setNewScanPrice(e.target.value)}
                    placeholder="2500"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:border-teal-500"
                  />
                </div>
                <div className="sm:col-span-3 flex items-end">
                  <button
                    type="submit"
                    className="w-full py-2.5 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm flex items-center justify-center gap-1.5 shadow-xs transition"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Scan</span>
                  </button>
                </div>
              </form>
            </div>

            {/* EXISTING PRESET SCAN LIST TABLE */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900">
                  Existing Preset Scans ({scanCatalog.length})
                </h3>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="py-3.5 px-4 w-12">#</th>
                      <th className="py-3.5 px-4">Scanning Type</th>
                      <th className="py-3.5 px-4 text-right">Approved Rate</th>
                      <th className="py-3.5 px-4 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {scanCatalog.map((scan, index) => {
                      const isEditingThis = editingScanId === scan.id;
                      return (
                        <tr key={scan.id} className="hover:bg-slate-50/80">
                          <td className="py-3.5 px-4 text-slate-400 font-mono text-xs">
                            {index + 1}
                          </td>
                          <td className="py-3.5 px-4">
                            {isEditingThis ? (
                              <input
                                type="text"
                                value={editScanName}
                                onChange={(e) => setEditScanName(e.target.value)}
                                className="w-full px-3 py-1.5 rounded-lg border border-teal-400 text-sm font-semibold"
                              />
                            ) : (
                              <span className="font-bold text-slate-900">{scan.name}</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right font-extrabold text-slate-900">
                            {isEditingThis ? (
                              <input
                                type="number"
                                value={editScanPrice}
                                onChange={(e) => setEditScanPrice(e.target.value)}
                                className="w-28 px-2.5 py-1.5 rounded-lg border border-teal-400 text-right text-sm font-bold"
                              />
                            ) : (
                              formatINR(scan.price)
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-center whitespace-nowrap">
                            {isEditingThis ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleSaveEditCatalogScan(scan.id)}
                                  className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingScanId(null)}
                                  className="px-2.5 py-1.5 rounded-lg bg-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-300"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleStartEditCatalogScan(scan)}
                                  className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition"
                                  title="Edit scan name or price"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteCatalogScan(scan)}
                                  className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition"
                                  title="Remove scan from preset list"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ====================================================
            TAB 3: DOCTOR DASHBOARD & REPORTS (ANALYTICS ONLY)
        ==================================================== */}
        {activeTab === 'dashboard' && isDoctorMode && (
          <div className="space-y-6">
            {/* FILTER BAR & EXCEL EXPORT */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 sm:p-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    { id: 'today', label: 'Today' },
                    { id: 'week', label: 'This Week' },
                    { id: 'month', label: 'This Month' },
                    { id: 'all', label: 'All Time' },
                    { id: 'custom', label: 'Custom Duration' }
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setDateFilter(tab.id)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                        dateFilter === tab.id
                          ? 'bg-teal-600 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={handleExportExcel}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition"
                  >
                    <Download className="w-4 h-4" />
                    <span>Export Excel</span>
                  </button>
                </div>
              </div>

              {dateFilter === 'custom' && (
                <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-600">From:</span>
                    <input
                      type="date"
                      value={customFrom}
                      onChange={(e) => {
                        const newFrom = e.target.value;
                        setCustomFrom(newFrom);
                        if (newFrom && customTo && customTo < newFrom) {
                          setCustomTo(newFrom);
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-600">To:</span>
                    <input
                      type="date"
                      min={customFrom || undefined}
                      value={customTo}
                      onChange={(e) => {
                        const newTo = e.target.value;
                        if (newTo && customFrom && newTo < customFrom) {
                          setCustomTo(customFrom);
                          showToast('To date cannot be earlier than From date.', 'error');
                        } else {
                          setCustomTo(newTo);
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* KPI SUMMARY CARDS */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
                <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wider mb-2">
                  <span>Total Scans Performed</span>
                  <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <Activity className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                  {dashboardMetrics.totalScansCount}
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  Across <strong>{dashboardMetrics.totalInvoices}</strong> generated invoices
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
                <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wider mb-2">
                  <span>Unique Patients</span>
                  <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                    <Users className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                  {dashboardMetrics.uniquePatientsCount}
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  Tracked via Unique Patient IDs
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
                <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wider mb-2">
                  <span>Total Revenue</span>
                  <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center">
                    <IndianRupee className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                  {formatINR(dashboardMetrics.totalRevenue)}
                </div>
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-500 font-medium">
                  <span>UPI: {formatINR(dashboardMetrics.paymentBreakdown.UPI || 0)}</span>
                  <span>•</span>
                  <span>Cash: {formatINR(dashboardMetrics.paymentBreakdown.Cash || 0)}</span>
                  <span>•</span>
                  <span>Card: {formatINR(dashboardMetrics.paymentBreakdown.Card || 0)}</span>
                </div>
              </div>
            </div>

            {/* SCAN TYPE BREAKDOWN */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
              <h3 className="text-base font-bold text-slate-900 mb-1">
                Scan Volume Breakdown by Scanning Type
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                Scans performed and revenue share per scanning type in the selected duration
              </p>

              {dashboardMetrics.sortedScanTypes.length === 0 ? (
                <p className="text-sm text-slate-400 py-4">No scan data in this date range.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3">
                  {dashboardMetrics.sortedScanTypes.map((item) => {
                    const countPct = Math.round(
                      (item.count / Math.max(1, dashboardMetrics.totalScansCount)) * 100
                    );
                    const revPct =
                      dashboardMetrics.totalRevenue > 0
                        ? Math.round((item.revenue / dashboardMetrics.totalRevenue) * 100)
                        : 0;
                    return (
                      <div key={item.name}>
                        <div className="flex justify-between items-baseline gap-2 text-xs font-semibold mb-1">
                          <span className="text-slate-800 truncate">{item.name}</span>
                          <span className="text-teal-700 font-bold shrink-0">
                            {item.count} {item.count === 1 ? 'scan' : 'scans'} ({countPct}%) •{' '}
                            {formatINR(item.revenue)} ({revPct}%)
                          </span>
                        </div>
                        <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-teal-600 rounded-full transition-all duration-500"
                            style={{ width: `${countPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* INVOICE RECORDS LEDGER */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Invoice Records ({filteredInvoices.length})
                  </h3>
                  <p className="text-xs text-slate-500">
                    All finalized invoices for the selected duration — print, edit, or delete directly
                  </p>
                </div>

                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search invoice, patient, phone..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs outline-none focus:border-teal-500"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="py-3.5 px-4">Invoice & Date</th>
                      <th className="py-3.5 px-4">Patient ID</th>
                      <th className="py-3.5 px-4">Patient Details</th>
                      <th className="py-3.5 px-4">Scanning Type</th>
                      <th className="py-3.5 px-4 text-right">Amount</th>
                      <th className="py-3.5 px-4 text-center">Status</th>
                      <th className="py-3.5 px-4 text-center">Doctor Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredInvoices.length === 0 ? (
                      <tr>
                        <td colSpan="7" className="py-10 text-center text-slate-400 text-sm">
                          No invoices found matching your filter criteria.
                        </td>
                      </tr>
                    ) : (
                      filteredInvoices.map((inv) => {
                        const hasPendingEdit = inv.editRequest && inv.editRequest.status === 'pending';
                        return (
                          <tr key={inv.id} className="hover:bg-slate-50/80 transition">
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <div className="font-mono font-bold text-slate-900 text-xs">
                                {inv.invoiceNumber}
                              </div>
                              <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                                <Calendar className="w-3 h-3" />
                                {formatDisplayDate(inv.invoiceDate)}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <span className="px-2 py-1 rounded-md bg-teal-50 text-teal-800 font-mono text-xs font-bold border border-teal-100">
                                {inv.patientId}
                              </span>
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="font-bold text-slate-900">{inv.patientName}</div>
                              <div className="text-xs text-slate-500">
                                {inv.age} yrs • {inv.phone}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 max-w-xs">
                              <div className="flex flex-wrap gap-1">
                                {(inv.scans || []).map((s, idx) => (
                                  <span
                                    key={idx}
                                    className="inline-block px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-medium"
                                  >
                                    {s.name}
                                  </span>
                                ))}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              <div className="font-extrabold text-slate-900">
                                {formatINR(inv.netAmount)}
                              </div>
                              <span className="inline-block mt-0.5 px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600">
                                {inv.paymentMode}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-center whitespace-nowrap">
                              {hasPendingEdit ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold">
                                  <Clock className="w-3.5 h-3.5" />
                                  Edit Pending
                                </span>
                              ) : inv.lastEditDecision?.status === 'approved' ? (
                                <div className="inline-flex flex-col items-center">
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    Edit Approved
                                  </span>
                                  <span className="text-[10px] text-slate-500 mt-0.5">
                                    {formatDateTime(inv.lastEditDecision.decidedAt)}
                                  </span>
                                </div>
                              ) : inv.lastEditDecision?.status === 'rejected' ? (
                                <div className="inline-flex flex-col items-center">
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold">
                                    <AlertCircle className="w-3.5 h-3.5" />
                                    Edit Rejected
                                  </span>
                                  <span className="text-[10px] text-slate-500 mt-0.5">
                                    {formatDateTime(inv.lastEditDecision.decidedAt)}
                                  </span>
                                </div>
                              ) : inv.lastEditDecision?.status === 'doctor_edited' ? (
                                <div className="inline-flex flex-col items-center">
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-bold">
                                    <Edit3 className="w-3.5 h-3.5" />
                                    Edited by Doctor
                                  </span>
                                  <span className="text-[10px] text-slate-500 mt-0.5">
                                    {formatDateTime(inv.lastEditDecision.decidedAt)}
                                  </span>
                                </div>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Finalized
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-center whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  onClick={() => setPrintInvoice(inv)}
                                  className="p-1.5 rounded-lg text-slate-500 hover:text-teal-700 hover:bg-teal-50 transition"
                                  title="Print Receipt"
                                >
                                  <Printer className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleSendWhatsAppReceipt(inv)}
                                  className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 transition"
                                  title="Send Receipt on WhatsApp"
                                >
                                  <MessageCircle className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleOpenEditInvoice(inv)}
                                  className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 transition"
                                  title="Edit Invoice Directly"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleDeleteInvoice(inv)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                                  title="Delete Invoice"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ====================================================
            TAB 4: APPROVALS (PENDING, APPROVED & REJECTED)
        ==================================================== */}
        {activeTab === 'approvals' && isDoctorMode && (
          <div className="space-y-6">
            {/* PENDING APPROVALS TABLE */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Pending Approval Requests ({pendingApprovalInvoices.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Inspect Before vs. After changes before approving or rejecting receptionist edit requests
                  </p>
                </div>
                {pendingApprovalInvoices.length > 0 && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold">
                    <Clock className="w-3.5 h-3.5" />
                    Action Required
                  </span>
                )}
              </div>

              {pendingApprovalInvoices.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-400">
                  No pending edit requests awaiting your approval.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="py-3.5 px-4">Invoice & Date</th>
                        <th className="py-3.5 px-4">Patient</th>
                        <th className="py-3.5 px-4">Reason for Edit</th>
                        <th className="py-3.5 px-4 text-right">Amount (Old → New)</th>
                        <th className="py-3.5 px-4 text-center">Requested On</th>
                        <th className="py-3.5 px-4 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {pendingApprovalInvoices.map((inv) => {
                        const proposed = inv.editRequest?.proposedData || {};
                        return (
                          <tr key={inv.id} className="bg-amber-50/30 hover:bg-amber-50/60 transition">
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <div className="font-mono font-bold text-slate-900 text-xs">
                                {inv.invoiceNumber}
                              </div>
                              <div className="text-xs text-slate-500 mt-0.5">
                                {formatDisplayDate(inv.invoiceDate)}
                              </div>
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="font-bold text-slate-900">{inv.patientName}</div>
                              <div className="text-xs text-slate-500">
                                <span className="font-mono text-teal-700 font-semibold">
                                  {inv.patientId}
                                </span>{' '}
                                • {inv.phone}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 max-w-xs">
                              <p className="text-xs font-medium text-amber-950">
                                "{inv.editRequest?.reason}"
                              </p>
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap text-xs">
                              <span className="text-slate-500 line-through mr-1.5">
                                {formatINR(inv.netAmount)}
                              </span>
                              <span className="font-extrabold text-slate-900">
                                {formatINR(proposed.netAmount ?? inv.netAmount)}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-center whitespace-nowrap text-xs text-slate-600">
                              {formatDateTime(inv.editRequest?.requestedAt)}
                            </td>
                            <td className="py-3.5 px-4 text-center whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setReviewDiffInvoice(inv)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-xs transition"
                              >
                                <AlertCircle className="w-3.5 h-3.5" />
                                <span>Review Changes</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* APPROVED & REJECTED HISTORY TABLE */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Approved & Rejected History ({approvalHistoryRecords.length})
                  </h3>
                  <p className="text-xs text-slate-500">
                    Complete audit log of all past invoice edit decisions (rejected requests leave original metrics untouched)
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  {[
                    { id: 'all', label: 'All History' },
                    { id: 'approved', label: 'Approved' },
                    { id: 'rejected', label: 'Rejected' },
                    { id: 'doctor_edited', label: 'Doctor Edited' }
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setApprovalHistoryFilter(f.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                        approvalHistoryFilter === f.id
                          ? 'bg-teal-600 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {approvalHistoryRecords.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-400">
                  No approved or rejected edit history records yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="py-3.5 px-4">Invoice & Patient</th>
                        <th className="py-3.5 px-4">Edit Reason</th>
                        <th className="py-3.5 px-4">Requested Changes</th>
                        <th className="py-3.5 px-4 text-center">Decision</th>
                        <th className="py-3.5 px-4 text-center">Date & Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {approvalHistoryRecords.map((entry) => (
                        <tr key={entry.id} className="hover:bg-slate-50/80">
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="font-mono font-bold text-slate-900 text-xs">
                              {entry.invoiceNumber}
                            </div>
                            <div className="text-xs text-slate-600 mt-0.5">
                              {entry.patientName}{' '}
                              <span className="font-mono text-[11px] text-teal-700 font-semibold">
                                ({entry.patientId})
                              </span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 max-w-xs text-xs text-slate-700">
                            {entry.reason ? `"${entry.reason}"` : '—'}
                          </td>
                          <td className="py-3.5 px-4 max-w-md">
                            {Array.isArray(entry.diffs) && entry.diffs.length > 0 ? (
                              <div className="space-y-1">
                                {entry.diffs.map((d, idx) => (
                                  <div key={idx} className="text-xs">
                                    <span className="font-semibold text-slate-700">
                                      {d.label}:
                                    </span>{' '}
                                    <span className="text-rose-700 line-through">{d.oldVal}</span>{' '}
                                    <span className="text-slate-400">→</span>{' '}
                                    <span className="font-bold text-emerald-800">{d.newVal}</span>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-center whitespace-nowrap">
                            {entry.status === 'approved' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Edit Approved
                              </span>
                            ) : entry.status === 'doctor_edited' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-bold">
                                <Edit3 className="w-3.5 h-3.5" />
                                Edited by Doctor
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold">
                                <AlertCircle className="w-3.5 h-3.5" />
                                Edit Rejected
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-center whitespace-nowrap text-xs text-slate-600">
                            {formatDateTime(entry.decidedAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ====================================================
            TAB 5: PATIENTS DIRECTORY (DOCTOR ONLY)
        ==================================================== */}
        {activeTab === 'patients' && isDoctorMode && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Patient Master Records ({uniquePatients.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Every patient is tracked with a Unique Patient ID for repeat scan visits
                </p>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={patientSearch}
                  onChange={(e) => setPatientSearch(e.target.value)}
                  placeholder="Search Patient ID, Name, Phone..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs outline-none focus:border-teal-500"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3.5 px-4">Unique Patient ID</th>
                    <th className="py-3.5 px-4">Patient Name</th>
                    <th className="py-3.5 px-4">Age</th>
                    <th className="py-3.5 px-4">Phone Number</th>
                    <th className="py-3.5 px-4 text-center">Total Visits</th>
                    <th className="py-3.5 px-4 text-right">Total Discount</th>
                    <th className="py-3.5 px-4 text-right">Total Billed</th>
                    <th className="py-3.5 px-4 text-center">Quick Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {uniquePatients
                    .filter((p) => {
                      if (!patientSearch.trim()) return true;
                      const q = patientSearch.toLowerCase();
                      return (
                        p.patientId.toLowerCase().includes(q) ||
                        p.patientName.toLowerCase().includes(q) ||
                        p.phone.includes(q)
                      );
                    })
                    .map((patient) => (
                      <tr key={patient.patientId} className="hover:bg-slate-50/80">
                        <td className="py-3.5 px-4">
                          <span className="px-2.5 py-1 rounded-md bg-teal-50 text-teal-800 font-mono text-xs font-bold border border-teal-100">
                            {patient.patientId}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-bold text-slate-900">
                          {patient.patientName}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600">{patient.age} yrs</td>
                        <td className="py-3.5 px-4 text-slate-600 font-mono text-xs">
                          {patient.phone}
                        </td>
                        <td className="py-3.5 px-4 text-center font-bold text-slate-800">
                          {patient.totalVisits}
                        </td>
                        <td className="py-3.5 px-4 text-right font-semibold text-emerald-700">
                          {formatINR(patient.totalDiscount)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-extrabold text-slate-900">
                          {formatINR(patient.totalSpent)}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <button
                            onClick={() => {
                              handleSelectReturningPatient(patient);
                              setActiveTab('billing');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-teal-50 text-teal-800 hover:bg-teal-100 text-xs font-bold transition"
                          >
                            + New Scan Bill
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* ==========================================
          MODAL: DOCTOR PIN LOGIN
      ========================================== */}
      {showPinModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl max-w-sm w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-amber-400" />
                <h3 className="font-bold text-sm">Doctor Admin Verification</h3>
              </div>
              <button
                onClick={() => setShowPinModal(false)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleVerifyDoctorPin} className="p-5 space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                Enter your <strong>Doctor PIN</strong> to unlock Revenue Reports, Edit Approvals, Excel Export, and Preset Scan Rates.
              </p>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Doctor PIN (Default: 1234)
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  autoFocus
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="••••"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-center text-lg tracking-widest font-mono font-bold outline-none focus:border-indigo-600"
                />
                {pinError && (
                  <p className="mt-1.5 text-xs font-semibold text-rose-600">{pinError}</p>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowPinModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs"
                >
                  Unlock Doctor Mode
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==========================================
          MODAL: RECEPTIONIST "REQUEST EDIT" FORM
      ========================================== */}
      {requestEditInvoice && reqEditForm && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-5 py-4 bg-amber-600 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">
                  Request Edit for Invoice {requestEditInvoice.invoiceNumber}
                </h3>
                <p className="text-[11px] text-amber-100">
                  Changes will only take effect after the Doctor reviews and approves the diff
                </p>
              </div>
              <button
                onClick={() => setRequestEditInvoice(null)}
                className="p-1 text-amber-100 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitEditRequest} className="p-5 overflow-y-auto space-y-4 text-sm">
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
                <label className="block text-xs font-bold text-amber-950 mb-1">
                  Reason for Editing Invoice <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={reqEditReason}
                  onChange={(e) => setReqEditReason(e.target.value)}
                  placeholder="e.g., Patient requested Growth Scan instead of Dating Scan / Corrected phone number"
                  className="w-full px-3 py-2 rounded-lg border border-amber-300 bg-white text-xs outline-none focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Patient Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={reqEditForm.patientName}
                    onChange={(e) => setReqEditForm({ ...reqEditForm, patientName: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Age *</label>
                  <input
                    type="number"
                    required
                    value={reqEditForm.age}
                    onChange={(e) => setReqEditForm({ ...reqEditForm, age: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700">Phone *</label>
                    <span
                      className={`text-[10px] font-mono font-semibold ${
                        reqEditForm.phone.length === 10 ? 'text-emerald-600' : 'text-slate-400'
                      }`}
                    >
                      {reqEditForm.phone.length}/10
                    </span>
                  </div>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    value={reqEditForm.phone}
                    onChange={(e) => {
                      const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 10);
                      setReqEditForm({ ...reqEditForm, phone: digitsOnly });
                      if (digitsOnly.length === 10) setReqEditPhoneError('');
                    }}
                    className={`w-full px-3 py-2 rounded-lg border ${
                      reqEditPhoneError ? 'border-rose-500 bg-rose-50/30' : 'border-slate-300'
                    }`}
                  />
                  {reqEditPhoneError && (
                    <p className="mt-1 text-[10px] font-semibold text-rose-600">
                      {reqEditPhoneError}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Invoice Date
                  </label>
                  <input
                    type="date"
                    value={reqEditForm.invoiceDate}
                    onChange={(e) => setReqEditForm({ ...reqEditForm, invoiceDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Ref. Doctor
                  </label>
                  <input
                    type="text"
                    value={reqEditForm.referringDoctor}
                    onChange={(e) =>
                      setReqEditForm({ ...reqEditForm, referringDoctor: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Discount (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={reqEditForm.discount}
                    onChange={(e) => setReqEditForm({ ...reqEditForm, discount: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Payment Mode
                  </label>
                  <select
                    value={reqEditForm.paymentMode}
                    onChange={(e) => setReqEditForm({ ...reqEditForm, paymentMode: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="UPI">UPI</option>
                    <option value="Cash">Cash</option>
                    <option value="Card">Card</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Toggle Scans Performed
                </label>
                <div className="flex flex-wrap gap-1.5 p-3 rounded-xl bg-slate-50 border border-slate-200 max-h-36 overflow-y-auto">
                  {scanCatalog.map((catScan) => {
                    const active = reqEditForm.scans.some((s) => s.name === catScan.name);
                    return (
                      <button
                        key={catScan.id}
                        type="button"
                        onClick={() => handleToggleScanInReqEditForm(catScan)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${
                          active
                            ? 'bg-teal-600 text-white border-teal-700'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        {active ? '✓ ' : '+ '}
                        {catScan.name} ({formatINR(catScan.price)})
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Clinical / Scan Notes
                </label>
                <input
                  type="text"
                  value={reqEditForm.notes}
                  onChange={(e) => setReqEditForm({ ...reqEditForm, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setRequestEditInvoice(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-xs"
                >
                  Send Edit Request to Doctor
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==========================================
          MODAL: DOCTOR DIFF REVIEW (BEFORE vs. AFTER)
      ========================================== */}
      {reviewDiffInvoice && reviewDiffInvoice.editRequest && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">
                  Review Requested Changes — {reviewDiffInvoice.invoiceNumber}
                </h3>
                <p className="text-[11px] text-slate-300">
                  Patient ID: {reviewDiffInvoice.patientId} • Compare original vs. proposed values
                </p>
              </div>
              <button
                onClick={() => setReviewDiffInvoice(null)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200">
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-800 mb-1">
                  Receptionist's Reason for Edit
                </div>
                <p className="text-sm font-semibold text-amber-950">
                  "{reviewDiffInvoice.editRequest.reason}"
                </p>
              </div>

              {(() => {
                const diffs = getChangedFieldsDiff(reviewDiffInvoice);
                if (diffs.length === 0) {
                  return (
                    <div className="p-6 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
                      No field values were altered in this request.
                    </div>
                  );
                }
                return (
                  <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-100 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-600">
                          <th className="py-2.5 px-3.5 w-1/4">Field</th>
                          <th className="py-2.5 px-3.5 w-[37.5%]">Original Saved Value</th>
                          <th className="py-2.5 px-3.5 w-[37.5%]">Proposed New Value</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {diffs.map((d, idx) => (
                          <tr key={idx}>
                            <td className="py-3 px-3.5 font-bold text-slate-800 bg-slate-50/60">
                              {d.label}
                            </td>
                            <td className="py-3 px-3.5 bg-rose-50/60 text-rose-800 line-through">
                              {d.oldVal}
                            </td>
                            <td className="py-3 px-3.5 bg-emerald-50/70 text-emerald-900 font-bold">
                              {d.newVal}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              })()}
            </div>

            <div className="px-5 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => handleRejectEditRequest(reviewDiffInvoice)}
                className="px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition"
              >
                Reject & Keep Original
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setReviewDiffInvoice(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-200"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => handleApproveEditRequest(reviewDiffInvoice)}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Approve & Apply Changes</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==========================================
          MODAL: DOCTOR DIRECT EDIT SAVED INVOICE
      ========================================== */}
      {editingInvoice && editForm && isDoctorMode && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-5 py-4 bg-indigo-950 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">
                  Edit Invoice {editingInvoice.invoiceNumber} ({editingInvoice.patientId})
                </h3>
                <p className="text-[11px] text-indigo-200">
                  Doctor Direct Override • Updates take effect immediately
                </p>
              </div>
              <button
                onClick={() => setEditingInvoice(null)}
                className="p-1 text-indigo-300 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditedInvoice} className="p-5 overflow-y-auto space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Patient Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.patientName}
                    onChange={(e) => setEditForm({ ...editForm, patientName: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Age *</label>
                  <input
                    type="number"
                    required
                    value={editForm.age}
                    onChange={(e) => setEditForm({ ...editForm, age: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700">Phone *</label>
                    <span
                      className={`text-[10px] font-mono font-semibold ${
                        editForm.phone.length === 10 ? 'text-emerald-600' : 'text-slate-400'
                      }`}
                    >
                      {editForm.phone.length}/10
                    </span>
                  </div>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    value={editForm.phone}
                    onChange={(e) => {
                      const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 10);
                      setEditForm({ ...editForm, phone: digitsOnly });
                      if (digitsOnly.length === 10) setEditPhoneError('');
                    }}
                    className={`w-full px-3 py-2 rounded-lg border ${
                      editPhoneError ? 'border-rose-500 bg-rose-50/30' : 'border-slate-300'
                    }`}
                  />
                  {editPhoneError && (
                    <p className="mt-1 text-[10px] font-semibold text-rose-600">{editPhoneError}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Invoice Date
                  </label>
                  <input
                    type="date"
                    value={editForm.invoiceDate}
                    onChange={(e) => setEditForm({ ...editForm, invoiceDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Discount (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={editForm.discount}
                    onChange={(e) => setEditForm({ ...editForm, discount: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Payment Mode
                  </label>
                  <select
                    value={editForm.paymentMode}
                    onChange={(e) => setEditForm({ ...editForm, paymentMode: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="UPI">UPI</option>
                    <option value="Cash">Cash</option>
                    <option value="Card">Card</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Toggle Scans Performed
                </label>
                <div className="flex flex-wrap gap-1.5 p-3 rounded-xl bg-slate-50 border border-slate-200 max-h-32 overflow-y-auto">
                  {scanCatalog.map((catScan) => {
                    const active = editForm.scans.some((s) => s.name === catScan.name);
                    return (
                      <button
                        key={catScan.id}
                        type="button"
                        onClick={() => handleToggleScanInEditForm(catScan)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${
                          active
                            ? 'bg-teal-600 text-white border-teal-700'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        {active ? '✓ ' : '+ '}
                        {catScan.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Selected Scans & Rates
                </label>
                {editForm.scans.map((s, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-50 border border-slate-200"
                  >
                    <span className="text-xs font-semibold text-slate-800">{s.name}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-400">₹</span>
                      <input
                        type="number"
                        value={s.price}
                        onChange={(e) => handleUpdateEditScanPrice(idx, e.target.value)}
                        className="w-24 px-2 py-1 text-right text-xs font-bold border border-slate-300 rounded-md bg-white"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingInvoice(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==========================================
          MODAL: PRINTABLE RECEIPT PREVIEW
      ========================================== */}
      {printInvoice && (() => {
        const accentColor = clinicSettings.invoiceAccentColor || '#54397E';
        const accentSoftBg = hexToRgba(accentColor, 0.08);
        const accentBadgeBg = hexToRgba(accentColor, 0.11);

        const upperClinicName = activeClinicName.toUpperCase();
        const titleWords = upperClinicName.split(/\s+/);
        const primaryBrandWord = titleWords[0] || upperClinicName;
        const secondaryBrandLine = titleWords.slice(1).join(' ');
        const signatoryClinicLabel = toTitleCase(activeClinicName);

        return (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl border border-slate-200 overflow-hidden my-8">
              <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between no-print">
                <span className="text-sm font-bold flex items-center gap-2">
                  <Printer className="w-4 h-4 text-teal-400" />
                  Invoice Receipt Preview ({printInvoice.invoiceNumber})
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSendWhatsAppReceipt(printInvoice)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
                    title="Send receipt copy via WhatsApp"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>WhatsApp</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadReceiptFile(printInvoice)}
                    className="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold flex items-center gap-1.5"
                    title="Download printable receipt file"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintReceipt}
                    className="px-3.5 py-1.5 rounded-lg bg-teal-500 hover:bg-teal-600 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print Now</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrintInvoice(null)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-white"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* RECEIPT SHEET */}
              <div className="bg-white text-slate-900 flex flex-col justify-between">
                <div>
                  {/* HEADER: UPLOADED BANNER OR DYNAMIC CLINIC LETTERHEAD */}
                  {clinicSettings.headerBannerUrl ? (
                    <div className="px-6 sm:px-8 pt-5 pb-3 border-b border-slate-200 text-center bg-white">
                      <img
                        src={clinicSettings.headerBannerUrl}
                        alt="Invoice Header Banner"
                        className="max-h-32 mx-auto object-contain"
                      />
                    </div>
                  ) : (
                    <>
                      <div className="pt-6 px-6 sm:px-8 pb-4 bg-white flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-5">
                        {clinicSettings.logoUrl ? (
                          <img
                            src={clinicSettings.logoUrl}
                            alt="Clinic Logo"
                            className="w-20 h-20 sm:w-24 sm:h-24 object-contain shrink-0"
                          />
                        ) : (
                          <svg
                            className="w-20 h-20 sm:w-24 sm:h-24 shrink-0"
                            viewBox="0 0 140 130"
                            fill="none"
                            xmlns="http://www.w3.org/2000/svg"
                            aria-label="Clinic Emblem"
                          >
                            <path
                              d="M68 118 C32 104 12 76 14 45 C16 21 36 8 56 15 C61 17 65 20 68 24 C57 17 37 21 29 38 C22 54 27 78 48 95 C56 101 64 106 76 108 C71 112 69 115 68 118 Z"
                              fill="#54397E"
                            />
                            <path
                              d="M37 96 C46 103 57 107 69 108 C72 108 73 111 70 112 C56 113 43 108 34 100 Z"
                              fill="#54397E"
                            />
                            <path
                              d="M44 105 C53 110 63 113 74 113 C76 113 77 116 74 117 C62 118 51 114 41 108 Z"
                              fill="#54397E"
                            />
                            <path
                              d="M72 118 C108 104 128 76 126 45 C124 21 104 8 84 15 C79 17 75 20 72 24 C83 17 103 21 111 38 C118 54 113 78 92 95 C84 101 76 106 64 108 C69 112 71 115 72 118 Z"
                              fill="#D82A5E"
                            />
                            <path
                              d="M103 96 C94 103 83 107 71 108 C68 108 67 111 70 112 C84 113 97 108 106 100 Z"
                              fill="#D82A5E"
                            />
                            <circle cx="57" cy="48" r="15.5" fill="#D82A5E" />
                            <path
                              d="M68 42 C87 40 101 52 100 69 C99 84 85 95 69 92 C58 90 50 83 49 74 C48 67 54 62 62 63 C69 64 74 69 75 74 C79 73 83 68 82 61 C81 55 75 52 69 54 Z"
                              fill="#D82A5E"
                            />
                            <path
                              d="M66 54 C69 57 72 62 70 67"
                              stroke="#FFFFFF"
                              strokeWidth="2.4"
                              strokeLinecap="round"
                            />
                            <path
                              d="M60 72 C64 76 70 78 75 75"
                              stroke="#FFFFFF"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                            />
                            <circle cx="62" cy="46" r="1.7" fill="#FFFFFF" />
                          </svg>
                        )}

                        <div className="text-center sm:text-left">
                          <h1
                            className={`${
                              secondaryBrandLine
                                ? 'text-3xl sm:text-[42px]'
                                : 'text-2xl sm:text-[32px]'
                            } font-extrabold tracking-[0.04em] leading-none`}
                            style={{ color: accentColor }}
                          >
                            {primaryBrandWord}
                          </h1>
                          {secondaryBrandLine && (
                            <>
                              <div className="w-full h-[1.5px] bg-slate-500/70 my-1.5" />
                              <div className="text-base sm:text-[20px] font-semibold tracking-[0.27em] text-slate-900 leading-tight pl-0.5">
                                {secondaryBrandLine}
                              </div>
                            </>
                          )}
                          {activeClinicTagline && (
                            <p className="italic font-serif text-lg sm:text-[21px] text-slate-800 text-center mt-0.5 leading-tight">
                              {activeClinicTagline}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="w-full leading-none">
                        <svg className="w-full h-3 block" viewBox="0 0 800 14" preserveAspectRatio="none">
                          <polygon points="0,0 176,0 162,14 0,14" fill={accentColor} />
                          <polygon points="184,0 800,0 800,14 170,14" fill="#D82A5E" />
                        </svg>
                      </div>
                    </>
                  )}

                  {/* INVOICE BODY */}
                  <div className="px-6 sm:px-8 py-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                      <span
                        className="inline-block px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-widest"
                        style={{ backgroundColor: accentBadgeBg, color: accentColor }}
                      >
                        Scan Invoice / Payment Receipt
                      </span>
                      <div className="text-xs text-slate-500 font-medium">
                        Status: <span className="text-emerald-700 font-bold">PAID ({printInvoice.paymentMode})</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50/90 border border-slate-200 rounded-xl p-4 mb-5 text-xs">
                      <div className="space-y-1">
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-slate-500 min-w-[96px]">Patient Name:</span>
                          <strong className="text-slate-900 text-sm">{printInvoice.patientName}</strong>
                        </div>
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-slate-500 min-w-[96px]">Age / Mobile:</span>
                          <strong className="text-slate-800">
                            {printInvoice.age} Yrs • {printInvoice.phone}
                          </strong>
                        </div>
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-slate-500 min-w-[96px]">Patient ID:</span>
                          <strong
                            className="font-mono px-1.5 py-0.5 rounded text-xs"
                            style={{ backgroundColor: accentBadgeBg, color: accentColor }}
                          >
                            {printInvoice.patientId}
                          </strong>
                        </div>
                      </div>
                      <div className="space-y-1 sm:text-right border-t sm:border-t-0 pt-2.5 sm:pt-0 border-slate-200">
                        <div>
                          <span className="text-slate-500">Invoice No:</span>{' '}
                          <strong className="font-mono text-slate-900">{printInvoice.invoiceNumber}</strong>
                        </div>
                        <div>
                          <span className="text-slate-500">Invoice Date:</span>{' '}
                          <strong className="text-slate-900">{formatDisplayDate(printInvoice.invoiceDate)}</strong>
                        </div>
                        <div>
                          <span className="text-slate-500">Referring Doctor:</span>{' '}
                          <strong className="text-slate-900">{printInvoice.referringDoctor || 'Self'}</strong>
                        </div>
                      </div>
                    </div>

                    {/* SCAN PROCEDURE TABLE (MATCHED HEADER ACCENT COLOR) */}
                    <div className="overflow-hidden rounded-xl border border-slate-200 mb-5">
                      <table className="w-full text-left border-collapse text-xs sm:text-sm">
                        <thead>
                          <tr
                            className="text-white uppercase text-[11px] tracking-wider"
                            style={{ backgroundColor: accentColor }}
                          >
                            <th className="py-2.5 px-4 w-12 font-bold">#</th>
                            <th className="py-2.5 px-4 font-bold">Ultrasound / Scan Procedure</th>
                            <th className="py-2.5 px-4 text-right w-32 font-bold">Amount (₹)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {(printInvoice.scans || []).map((item, idx) => (
                            <tr key={idx} className={idx % 2 === 1 ? 'bg-slate-50/60' : 'bg-white'}>
                              <td className="py-3 px-4 text-slate-500 font-mono text-xs">
                                {String(idx + 1).padStart(2, '0')}
                              </td>
                              <td className="py-3 px-4 font-semibold text-slate-900">{item.name}</td>
                              <td className="py-3 px-4 text-right font-bold text-slate-900">
                                {formatINR(item.price)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* TOTALS SUMMARY BOX */}
                    <div className="flex justify-end mb-7">
                      <div className="w-full sm:w-72 rounded-xl border border-slate-200 bg-slate-50 overflow-hidden text-xs sm:text-sm">
                        <div className="px-4 py-2 flex justify-between text-slate-600 border-b border-slate-200">
                          <span>Sub Total</span>
                          <span className="font-semibold text-slate-800">
                            {formatINR(printInvoice.subTotal)}
                          </span>
                        </div>
                        {Number(printInvoice.discount) > 0 && (
                          <div className="px-4 py-2 flex justify-between text-emerald-700 border-b border-slate-200">
                            <span>Discount</span>
                            <span className="font-semibold">- {formatINR(printInvoice.discount)}</span>
                          </div>
                        )}
                        <div
                          className="px-4 py-2.5 flex justify-between items-center font-extrabold text-base"
                          style={{ backgroundColor: accentSoftBg, color: accentColor }}
                        >
                          <span>Net Paid ({printInvoice.paymentMode})</span>
                          <span>{formatINR(printInvoice.netAmount)}</span>
                        </div>
                      </div>
                    </div>

                    {/* AUTHORIZED SIGNATORY */}
                    <div className="border-t border-dashed border-slate-300 pt-14 flex justify-end text-[11px] text-slate-500">
                      <div className="text-right shrink-0">
                        <div className="w-40 border-b border-slate-400 mb-1.5 ml-auto" />
                        <div className="font-bold text-slate-800 text-xs">Authorized Signatory</div>
                        <div className="text-[10px] text-slate-500">For {signatoryClinicLabel}</div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* FOOTER: UPLOADED BANNER OR DYNAMIC CLINIC CONTACT FOOTER */}
                <div className="bg-white">
                  {clinicSettings.footerBannerUrl ? (
                    <div className="border-t border-slate-200 px-6 sm:px-8 py-4 text-center">
                      <img
                        src={clinicSettings.footerBannerUrl}
                        alt="Invoice Footer Banner"
                        className="max-h-28 mx-auto object-contain"
                      />
                    </div>
                  ) : (
                    <>
                      {(activeClinicPhone || activeClinicAddress || activeClinicEmail) && (
                        <div className="border-t border-slate-200 px-6 sm:px-8 py-4">
                          <div className="space-y-2 text-xs text-slate-800 font-medium">
                            {activeClinicPhone && (
                              <div className="flex items-center gap-2.5">
                                <span className="w-5 h-5 rounded bg-[#D82A5E] text-white flex items-center justify-center shrink-0">
                                  <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 24 24">
                                    <path d="M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.01-.24c1.12.37 2.33.57 3.58.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.61 21 3 13.39 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.46.57 3.58a1 1 0 0 1-.25 1.01l-2.2 2.2z" />
                                  </svg>
                                </span>
                                <span>{activeClinicPhone}</span>
                              </div>
                            )}
                            {activeClinicAddress && (
                              <div className="flex items-start sm:items-center gap-2.5">
                                <span className="w-5 h-5 rounded bg-[#D82A5E] text-white flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
                                  <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 24 24">
                                    <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z" />
                                  </svg>
                                </span>
                                <span>{activeClinicAddress}</span>
                              </div>
                            )}
                            {activeClinicEmail && (
                              <div className="flex items-center gap-2.5">
                                <span className="w-5 h-5 rounded bg-[#D82A5E] text-white flex items-center justify-center shrink-0">
                                  <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 24 24">
                                    <path d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4-8 5-8-5V6l8 5 8-5v2z" />
                                  </svg>
                                </span>
                                <span>{activeClinicEmail}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                      <div className="w-full h-1.5 flex">
                        <div className="w-[22%]" style={{ backgroundColor: accentColor }} />
                        <div className="flex-1 bg-[#D82A5E]" />
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ==========================================
          MODAL: CLINIC SETTINGS & WHITE-LABEL BRANDING (DOCTOR ONLY)
      ========================================== */}
      {showSettingsModal && settingsDraft && isDoctorMode && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">Clinic Branding, Invoice Banners & Doctor PIN</h3>
              <button
                onClick={() => setShowSettingsModal(false)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveClinicSettings} className="p-5 space-y-4 text-sm max-h-[82vh] overflow-y-auto">
              {/* HIDDEN FILE INPUTS FOR HEADER & FOOTER BANNERS */}
              <input
                ref={headerBannerInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => handleBannerUpload(e, 'headerBannerUrl')}
                className="hidden"
              />
              <input
                ref={footerBannerInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => handleBannerUpload(e, 'footerBannerUrl')}
                className="hidden"
              />

              {/* CLINIC NAME, TAGLINE & PIN */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Clinic Name (App, Reports & WhatsApp)
                  </label>
                  <input
                    type="text"
                    required
                    value={settingsDraft.headerTitle || ''}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        headerTitle: e.target.value,
                        clinicName: e.target.value.toUpperCase()
                      })
                    }
                    placeholder="e.g., Sukruti Fetal Care"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Clinic Tagline (Optional)
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.clinicTagline || ''}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, clinicTagline: e.target.value })
                    }
                    placeholder="e.g., Caring for tender lives"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Clinic Phone Number(s)
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.phone || ''}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, phone: e.target.value })
                    }
                    placeholder="e.g., 9844828260, 8313553309"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Clinic Email
                  </label>
                  <input
                    type="email"
                    value={settingsDraft.email || ''}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, email: e.target.value })
                    }
                    placeholder="e.g., clinic@gmail.com"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Clinic Address (Invoice & WhatsApp Footer)
                </label>
                <input
                  type="text"
                  value={settingsDraft.address || ''}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, address: e.target.value })
                  }
                  placeholder="Enter full clinic address"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>

              {/* INVOICE HEADER BANNER UPLOAD */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Invoice Header Banner (PNG / JPG)
                  </label>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                    <span>Table Color:</span>
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-slate-300 inline-block"
                      style={{ backgroundColor: clinicSettings.invoiceAccentColor || '#54397E' }}
                      title={`Matched Accent Color: ${clinicSettings.invoiceAccentColor || '#54397E'}`}
                    />
                  </span>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50 space-y-2.5">
                  {clinicSettings.headerBannerUrl ? (
                    <div className="bg-white border border-slate-200 rounded-lg p-2 text-center">
                      <img
                        src={clinicSettings.headerBannerUrl}
                        alt="Invoice Header Preview"
                        className="max-h-20 mx-auto object-contain"
                      />
                    </div>
                  ) : (
                    <div className="text-xs text-slate-500 bg-white border border-dashed border-slate-200 rounded-lg px-3 py-2">
                      Using dynamic letterhead for <strong>{toTitleCase(activeClinicName)}</strong>
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => headerBannerInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition"
                    >
                      Upload Header Banner
                    </button>
                    {clinicSettings.headerBannerUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          persistClinicBranding({
                            headerBannerUrl: '',
                            invoiceAccentColor: '#54397E'
                          })
                        }
                        className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition"
                      >
                        Reset Default
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* INVOICE FOOTER BANNER UPLOAD */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Invoice Footer Banner (PNG / JPG)
                </label>
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50 space-y-2.5">
                  {clinicSettings.footerBannerUrl ? (
                    <div className="bg-white border border-slate-200 rounded-lg p-2 text-center">
                      <img
                        src={clinicSettings.footerBannerUrl}
                        alt="Invoice Footer Preview"
                        className="max-h-20 mx-auto object-contain"
                      />
                    </div>
                  ) : (
                    <div className="text-xs text-slate-500 bg-white border border-dashed border-slate-200 rounded-lg px-3 py-2">
                      Using clinic contact details entered above as invoice footer
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => footerBannerInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition"
                    >
                      Upload Footer Banner
                    </button>
                    {clinicSettings.footerBannerUrl && (
                      <button
                        type="button"
                        onClick={() => persistClinicBranding({ footerBannerUrl: '' })}
                        className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition"
                      >
                        Reset Default
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* APP HEADER LOGO & DOCTOR PIN */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    App Navigation Logo
                  </label>
                  <div className="flex items-center gap-2.5 p-2 rounded-xl border border-slate-200 bg-slate-50">
                    {clinicSettings.logoUrl ? (
                      <img
                        src={clinicSettings.logoUrl}
                        alt="Clinic Logo Preview"
                        className="w-9 h-9 rounded-lg object-contain bg-white border border-slate-200 p-0.5 shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-lg bg-teal-600 text-white flex items-center justify-center shrink-0">
                        <Activity className="w-4 h-4" />
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => logoFileInputRef.current?.click()}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold transition"
                    >
                      Upload Logo
                    </button>
                    {clinicSettings.logoUrl && (
                      <button
                        type="button"
                        onClick={() => persistClinicBranding({ logoUrl: '' })}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Doctor Admin PIN (4–8 digits)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={8}
                    required
                    value={settingsDraft.doctorPin ?? ''}
                    onChange={(e) => {
                      const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 8);
                      setSettingsDraft({ ...settingsDraft, doctorPin: digitsOnly });
                    }}
                    placeholder="Enter 4-8 digit PIN"
                    className="w-full px-3 py-2.5 rounded-xl border border-indigo-300 bg-indigo-50/40 font-mono font-bold"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowSettingsModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold"
                >
                  Save Settings
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
