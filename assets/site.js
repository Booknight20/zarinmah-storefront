
const LISTINGS_API = '/api/listings';
const MARKET_API = '/api/market';

// Canonical province/city choices shared by seller, profile and storefront selectors.
// Include every provincial capital plus the commonly used major cities.
const majorCitiesByProvince = {
  'آذربایجان شرقی':['تبریز','مراغه','مرند','میانه','اهر','بناب','سراب','شبستر'],
  'آذربایجان غربی':['ارومیه','خوی','مهاباد','بوکان','میاندوآب','سلماس','نقده','پیرانشهر'],
  'اردبیل':['اردبیل','مشگین‌شهر','پارس‌آباد','خلخال','گرمی','نمین'],
  'اصفهان':['اصفهان','کاشان','خمینی‌شهر','نجف‌آباد','شاهین‌شهر','فلاورجان','گلپایگان','نائین'],
  'البرز':['کرج','فردیس','نظرآباد','هشتگرد','محمدشهر','اشتهارد'],
  'ایلام':['ایلام','دهلران','آبدانان','ایوان','مهران','دره‌شهر'],
  'بوشهر':['بوشهر','برازجان','گناوه','کنگان','جم','دیر','عسلویه'],
  'تهران':['تهران','شهریار','اسلامشهر','قدس','ملارد','ورامین','پاکدشت','دماوند','ری'],
  'چهارمحال و بختیاری':['شهرکرد','بروجن','فارسان','لردگان','اردل','فرخ‌شهر'],
  'خراسان جنوبی':['بیرجند','قائن','فردوس','طبس','نهبندان','سربیشه'],
  'خراسان رضوی':['مشهد','نیشابور','سبزوار','تربت‌حیدریه','کاشمر','قوچان','تربت‌جام','گناباد'],
  'خراسان شمالی':['بجنورد','شیروان','اسفراین','جاجرم','آشخانه','فاروج'],
  'خوزستان':['اهواز','دزفول','آبادان','خرمشهر','ماهشهر','اندیمشک','شوشتر','بهبهان'],
  'زنجان':['زنجان','ابهر','خرمدره','قیدار','سلطانیه'],
  'سمنان':['سمنان','شاهرود','دامغان','گرمسار','مهدی‌شهر'],
  'سیستان و بلوچستان':['زاهدان','چابهار','ایرانشهر','زابل','سراوان','خاش','کنارک'],
  'فارس':['شیراز','مرودشت','کازرون','جهرم','فسا','لار','داراب','آباده'],
  'قزوین':['قزوین','تاکستان','الوند','آبیک','بوئین‌زهرا'],
  'قم':['قم','جعفریه','کهک','سلفچگان'],
  'کردستان':['سنندج','سقز','مریوان','بانه','قروه','بیجار','کامیاران'],
  'کرمان':['کرمان','رفسنجان','سیرجان','جیرفت','بم','زرند','شهربابک','کهنوج'],
  'کرمانشاه':['کرمانشاه','اسلام‌آباد غرب','کنگاور','هرسین','سنقر','جوانرود','پاوه'],
  'کهگیلویه و بویراحمد':['یاسوج','دوگنبدان','دهدشت','لیکک','چرام'],
  'گلستان':['گرگان','گنبدکاووس','علی‌آباد کتول','آق‌قلا','بندرترکمن','مینودشت'],
  'گیلان':['رشت','بندر انزلی','لاهیجان','لنگرود','تالش','آستارا','رودسر','صومعه‌سرا'],
  'لرستان':['خرم‌آباد','بروجرد','دورود','الیگودرز','ازنا','کوهدشت','نورآباد','الشتر'],
  'مازندران':['ساری','بابل','آمل','قائم‌شهر','چالوس','نوشهر','تنکابن','بابلسر','بهشهر'],
  'مرکزی':['اراک','ساوه','خمین','محلات','دلیجان','تفرش','شازند'],
  'هرمزگان':['بندرعباس','میناب','قشم','کیش','بندرلنگه','جاسک','حاجی‌آباد'],
  'همدان':['همدان','ملایر','نهاوند','تویسرکان','کبودرآهنگ','اسدآباد'],
  'یزد':['یزد','میبد','اردکان','بافق','مهریز','ابرکوه']
};


const SUPABASE_URL = String(window.ZARINMAH_PUBLIC_CONFIG?.supabaseUrl || '').replace(/\/$/, '');
const SUPABASE_PUBLISHABLE_KEY = String(window.ZARINMAH_PUBLIC_CONFIG?.publishableKey || '');
const IS_ZARINMAH_STAGING = SUPABASE_URL === 'https://qijahxokldkaqmjinfvy.supabase.co';
// Public storefront data must remain usable even if the optional auth CDN is blocked.
const supabaseReady = (async () => {
  if (!window.supabase?.createClient) {
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://unpkg.com/@supabase/supabase-js@2';
      script.async = true;
      script.onload = resolve;
      script.onerror = () => reject(new Error('Supabase authentication library could not be loaded.'));
      document.head.appendChild(script);
    });
  }
  if (!window.supabase?.createClient) {
    throw new Error('Supabase authentication library is unavailable.');
  }
  return window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
})();
const supabaseClient = {
  auth: new Proxy({}, {
    get(_target, method) {
      return (...args) => supabaseReady.then(client => client.auth[method](...args));
    }
  })
};
let authPhoneE164 = '';
let pendingAuthPassword = '';
let phoneAuthMode = 'login';
let authResendTimer = null;
let currentAuthSession = null;
let currentUserProfile = null;
let currentUserRole = 'user';
let profileReady = false;

const ROLE_LABELS = { admin: 'مدیر کل', listing_manager: 'مدیر آگهی‌ها', member_manager: 'مدیر اعضا', user: 'کاربر عادی' };
const ROLE_DESCRIPTIONS = {
  admin: {
    summary: "مدیریت کامل سامانه و نظارت بر همه بخش‌ها.",
    permissions: "مشاهده و مدیریت آگهی‌ها و درخواست‌های خرید؛ مشاهده اطلاعات کامل اعضا و کد ملی؛ دسترسی به فاکتورهای خصوصی؛ فعال‌سازی و غیرفعال‌سازی حساب‌ها؛ تغییر نقش اعضا و مشاهده گزارش‌های مدیریتی.",
    limits: "تنها مدیر کل فعلی است و این نقش از پنل به عضو دیگری واگذار نمی‌شود."
  },
  listing_manager: {
    summary: "بررسی و مدیریت آگهی‌ها و درخواست‌های خرید.",
    permissions: "مشاهده آگهی‌های اعضا؛ بررسی، تأیید، رد و مدیریت وضعیت آگهی‌ها؛ رسیدگی به درخواست‌های خرید و مشاهده اطلاعات ضروری تماس برای انجام وظیفه.",
    limits: "بدون دسترسی به فاکتور خصوصی، کد ملی، مدیریت اعضا، تغییر نقش‌ها یا تنظیمات مدیریتی."
  },
  member_manager: {
    summary: "رسیدگی به حساب‌ها و اطلاعات اعضای سامانه.",
    permissions: "جست‌وجوی اعضا؛ مشاهده اطلاعات پروفایل و نشانی؛ مشاهده آگهی‌های هر عضو و جزئیات آن‌ها؛ ویرایش اطلاعات مجاز و فعال یا غیرفعال کردن حساب‌ها.",
    limits: "بدون دسترسی به کد ملی، فاکتور خصوصی، تأیید یا رد آگهی‌ها، مدیریت درخواست‌های خرید یا تغییر نقش اعضا."
  },
  user: {
    summary: "استفاده عادی از امکانات خریدوفروش زرین ماه.",
    permissions: "ثبت آگهی؛ مشاهده و ویرایش آگهی‌های خودش طبق قوانین؛ مدیریت اطلاعات حساب شخصی؛ ثبت و پیگیری درخواست‌های خرید؛ مشاهده آگهی‌های منتشرشده.",
    limits: "بدون دسترسی مدیریتی یا امکان مشاهده اطلاعات خصوصی سایر اعضا."
  }
};
const roleDescriptionText = role => {
  const info = ROLE_DESCRIPTIONS[role] || ROLE_DESCRIPTIONS.user;
  return info.summary + " اختیارات: " + info.permissions + " محدودیت‌ها: " + info.limits;
};
const renderRoleDescription = (role, className = "admin-role-description") => {
  const info = ROLE_DESCRIPTIONS[role] || ROLE_DESCRIPTIONS.user;
  const box = makeElement("div", className);
  box.appendChild(makeElement("strong", "", ROLE_LABELS[role] || ROLE_LABELS.user));
  box.appendChild(makeElement("p", "", info.summary));
  box.appendChild(makeElement("p", "", "اختیارات: " + info.permissions));
  box.appendChild(makeElement("p", "", "محدودیت‌ها: " + info.limits));
  return box;
};
const isSuperAdmin = () => currentUserRole === 'admin';
const canManageListings = () => ['admin', 'listing_manager'].includes(currentUserRole);
const canManageMembers = () => ['admin', 'member_manager'].includes(currentUserRole);
const canOpenAdminWorkspace = () => isSuperAdmin() || canManageListings() || canManageMembers();
let profileRequestId = 0;
let profileLoadingUserId = null;

function toEnglishDigits(value) {
  return String(value || '').replace(/[۰-۹٠-٩]/g, char => {
    const code = char.charCodeAt(0);
    return String(code >= 0x06F0 && code <= 0x06F9 ? code - 0x06F0 : code - 0x0660);
  });
}

function normalizeIranPhone(value) {
  let phone = toEnglishDigits(value).replace(/[\s()\-]/g, '');
  if (phone.startsWith('0098')) phone = '+98' + phone.slice(4);
  else if (phone.startsWith('098')) phone = '+98' + phone.slice(3);
  else if (phone.startsWith('98')) phone = '+' + phone;
  else if (phone.startsWith('09')) phone = '+98' + phone.slice(1);
  else if (phone.startsWith('9')) phone = '+98' + phone;
  return /^\+989\d{9}$/.test(phone) ? phone : '';
}

const isAccountPage = location.pathname.replace(/\/+$/, '') === '/account';
if (isAccountPage) document.body.classList.add('account-page-open');

function openAccountDrawer() {
  if (!isAccountPage) {
    window.location.assign('/account');
    return;
  }
  document.body.classList.remove('account-drawer-open');
  document.body.classList.add('account-page-open');
  const modal = document.getElementById('authModal');
  modal.classList.add('show');
  modal.setAttribute('aria-hidden', 'false');
  if (currentAuthSession) loadAccountPanel();
}

function openAccount() {
  if (!currentAuthSession) {
    openAuthModal();
    return;
  }
  if (isAccountPage) {
    openAccountDrawer();
    return;
  }
  // Keep the member workspace in the current tab as a dedicated page.
  window.location.assign('/account');
}

function openAuthModal() {
  const title = document.getElementById('authTitle');
  const subtitle = document.getElementById('authSubtitle');
  title.textContent = IS_ZARINMAH_STAGING ? 'ورود آزمایشی با شماره موبایل' : 'ورود به حساب زرین ماه';
  subtitle.textContent = 'با شماره موبایل و رمز عبور وارد شوید؛ ثبت‌نام و بازیابی رمز با تأیید پیامکی انجام می‌شود.';
  document.getElementById('authEmailModeEntry').style.display = 'none';
  toggleAuthMethod('phone');
  setPhoneAuthMode('login');
  document.getElementById('authModal').classList.add('show');
  document.getElementById('authModal').setAttribute('aria-hidden', 'false');
  document.getElementById('authMessage').textContent = '';
  if (!currentAuthSession) {
    document.getElementById(IS_ZARINMAH_STAGING ? 'authEmail' : 'authPhone').focus();
  }
}

function setAuthMessage(message) {
  document.getElementById('authMessage').textContent = message || '';
}

function toggleAuthMethod(method) {
  // Phone/password is the account method in both Preview and Production.
  const useEmail = false;
  document.getElementById('authPhoneMode').style.display = useEmail ? 'none' : 'block';
  document.getElementById('authEmailMode').style.display = useEmail ? 'block' : 'none';
  document.getElementById('authEmailModeEntry').style.display = 'none';
  document.getElementById('authBackToPhoneButton').style.display = 'none';
  setAuthMessage('');
  if (useEmail) {
    document.getElementById('authEmail').focus();
  } else {
    document.getElementById('authPhone').focus();
  }
}

function setEmailAuthBusy(busy) {
  ['authEmailSignInButton', 'authEmailSignUpButton', 'authBackToPhoneButton'].forEach(id => {
    document.getElementById(id).disabled = busy;
  });
}

async function signInWithEmail() {
  if (!IS_ZARINMAH_STAGING) return;
  const email = document.getElementById('authEmail').value.trim().toLowerCase();
  const password = document.getElementById('authEmailPassword').value;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) {
    setAuthMessage('ایمیل معتبر و رمز عبور حداقل ۸ نویسه‌ای وارد کنید.');
    return;
  }
  setEmailAuthBusy(true);
  setAuthMessage('در حال ورود با ایمیل…');
  try {
    const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error) throw error;
    if (!data.session) throw new Error('نشست ورود ایجاد نشد.');
    setAuthMessage('ورود با موفقیت انجام شد.');
    updateAuthUI(data.session);
    openAccountDrawer();
  } catch (error) {
    console.error('Preview email sign-in failed:', error);
    setAuthMessage(error.message || 'ورود انجام نشد؛ ایمیل و رمز عبور را بررسی کنید.');
  } finally {
    setEmailAuthBusy(false);
  }
}

async function signUpWithEmail() {
  if (!IS_ZARINMAH_STAGING) return;
  const email = document.getElementById('authEmail').value.trim().toLowerCase();
  const password = document.getElementById('authEmailPassword').value;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) {
    setAuthMessage('ایمیل معتبر و رمز عبور حداقل ۸ نویسه‌ای وارد کنید.');
    return;
  }
  setEmailAuthBusy(true);
  setAuthMessage('در حال ساخت حساب آزمایشی…');
  try {
    const { data, error } = await supabaseClient.auth.signUp({ email, password });
    if (error) throw error;
    if (data.session) {
      setAuthMessage('حساب آزمایشی ساخته شد و وارد شدید.');
      updateAuthUI(data.session);
      openAccountDrawer();
    } else {
      setAuthMessage('حساب ایجاد شد. ایمیل تأیید را بررسی کنید؛ سپس با همان ایمیل و رمز عبور وارد شوید.');
    }
  } catch (error) {
    console.error('Preview email sign-up failed:', error);
    setAuthMessage(error.message || 'ساخت حساب انجام نشد.');
  } finally {
    setEmailAuthBusy(false);
  }
}

function startAuthResendCooldown(seconds = 30) {
  const button = document.getElementById('authResendButton');
  const original = 'ارسال مجدد کد';
  let remaining = seconds;
  button.disabled = true;
  button.textContent = `ارسال مجدد (${remaining})`;
  clearInterval(authResendTimer);
  authResendTimer = setInterval(() => {
    remaining -= 1;
    if (remaining <= 0) {
      clearInterval(authResendTimer);
      button.disabled = false;
      button.textContent = original;
    } else {
      button.textContent = `ارسال مجدد (${remaining})`;
    }
  }, 1000);
}

function togglePasswordVisibility(inputId, button) {
  const input = document.getElementById(inputId);
  if (!input) return;
  const show = input.type === 'password';
  input.type = show ? 'text' : 'password';
  button.textContent = show ? 'پنهان' : 'نمایش';
  button.setAttribute('aria-pressed', show ? 'true' : 'false');
}
function validateStrongPassword(password) {
  const hasLetter = /\p{L}/u.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSymbol = /[^\p{L}0-9\s]/u.test(password);
  return password.length >= 12 && hasLetter && hasNumber && hasSymbol;
}
function updatePasswordStrength() {
  const input = document.getElementById('authPassword');
  const hint = document.getElementById('authPasswordStrength');
  const confirm = document.getElementById('authConfirmPassword');
  const confirmHint = document.getElementById('authConfirmPasswordHelp');
  if (!input || !hint) return;
  if (phoneAuthMode === 'login') { hint.style.display = 'none'; return; }
  hint.style.display = 'block';
  const password = input.value;
  const strong = validateStrongPassword(password);
  hint.className = 'password-strength ' + (strong ? 'good' : 'bad');
  hint.textContent = strong
    ? 'رمز عبور مناسب است: طول کافی، حروف، عدد و نماد دارد.'
    : 'برای امنیت بیشتر: حداقل ۱۲ نویسه شامل حرف، عدد و نماد انتخاب کنید.';
  if (confirm && confirmHint) {
    const matches = confirm.value.length > 0 && confirm.value === password;
    confirmHint.className = 'password-strength ' + (matches ? 'good' : 'bad');
    confirmHint.textContent = confirm.value.length === 0 ? 'رمز را دوباره وارد کنید.' : (matches ? 'تکرار رمز با رمز اصلی مطابقت دارد.' : 'دو رمز عبور یکسان نیستند.');
  }
}
function handleAuthOtpInput() {
  const input = document.getElementById('authOtp');
  input.value = toEnglishDigits(input.value).replace(/\D/g, '').slice(0, 6);
}
function setPhoneAuthMode(mode) {
  phoneAuthMode = ['signup', 'recovery'].includes(mode) ? mode : 'login';
  const setup = phoneAuthMode !== 'login';
  const isRecovery = phoneAuthMode === 'recovery';
  document.getElementById('authPhoneGroup').style.display = 'grid';
  document.getElementById('authPhonePasswordGroup').style.display = 'grid';
  document.getElementById('authOtpGroup').style.display = 'none';
  document.getElementById('authPhonePasswordLabel').textContent = setup ? 'رمز عبور جدید' : 'رمز عبور';
  document.getElementById('authPhonePasswordHelp').textContent = setup
    ? 'حداقل ۱۲ نویسه شامل حرف، عدد و نماد انتخاب کنید.'
    : 'برای ورود، رمز عبور حساب خود را وارد کنید.';
  document.getElementById('authConfirmPasswordGroup').style.display = setup ? 'grid' : 'none';
  document.getElementById('authPassword').value = '';
  document.getElementById('authConfirmPassword').value = '';
  document.getElementById('authPassword').type = 'password';
  document.getElementById('authConfirmPassword').type = 'password';
  document.querySelectorAll('#authPhonePasswordGroup .password-visibility-btn, #authConfirmPasswordGroup .password-visibility-btn').forEach(button => { button.textContent = 'نمایش'; button.setAttribute('aria-pressed', 'false'); });
  document.getElementById('authPassword').autocomplete = setup ? 'new-password' : 'current-password';
  document.getElementById('authPassword').oninput = updatePasswordStrength;
  document.getElementById('authConfirmPassword').oninput = updatePasswordStrength;
  updatePasswordStrength();
  document.getElementById('authPasswordLoginButton').style.display = setup ? 'none' : 'inline-block';
  document.getElementById('authSignupButton').style.display = setup ? 'none' : 'inline-block';
  document.getElementById('authRecoveryButton').style.display = setup ? 'none' : 'inline-block';
  document.getElementById('authSendButton').style.display = setup ? 'inline-block' : 'none';
  document.getElementById('authVerifyButton').style.display = 'none';
  document.getElementById('authResendButton').style.display = 'none';
  document.getElementById('authCancelSetupButton').style.display = setup ? 'inline-block' : 'none';
  document.getElementById('authPhoneHelp').textContent = setup
    ? (isRecovery
      ? 'کد فقط برای شماره‌ای ارسال می‌شود که قبلاً در زرین ماه حساب دارد.'
      : 'پس از تأیید مالکیت شماره، حساب شما ساخته می‌شود و رمز جدید ثبت خواهد شد.')
    : 'برای ساخت حساب یا تغییر رمز فراموش‌شده، گزینه مربوط را انتخاب کنید.';
  clearInterval(authResendTimer);
  authPhoneE164 = '';
  pendingAuthPassword = '';
  document.getElementById('authOtp').value = '';
  setAuthMessage('');
}

async function signInWithPhonePassword() {
  const phone = normalizeIranPhone(document.getElementById('authPhone').value);
  const password = document.getElementById('authPassword').value;
  if (!phone) return setAuthMessage('شماره موبایل معتبر وارد کنید؛ مانند 09123456789.');
  if (password.length < 8) return setAuthMessage('رمز عبور باید حداقل ۸ نویسه باشد.');
  const button = document.getElementById('authPasswordLoginButton');
  button.disabled = true;
  setAuthMessage('در حال ورود به حساب…');
  try {
    const { data, error } = await supabaseClient.auth.signInWithPassword({ phone, password });
    if (error) throw error;
    if (!data.session) throw new Error('نشست ورود ایجاد نشد.');
    setAuthMessage('ورود با موفقیت انجام شد.');
    updateAuthUI(data.session);
    openAccountDrawer();
  } catch (error) {
    console.error('Phone/password sign-in failed:', error);
    setAuthMessage('ورود انجام نشد؛ شماره موبایل و رمز عبور را بررسی کنید. برای بازیابی رمز از تأیید پیامکی استفاده کنید.');
  } finally {
    button.disabled = false;
  }
}

async function requestAuthOtp(isResend = false) {
  const phone = normalizeIranPhone(document.getElementById('authPhone').value);
  const password = document.getElementById('authPassword').value;
  if (!phone) {
    setAuthMessage('شماره موبایل معتبر وارد کنید؛ مانند 09123456789.');
    return;
  }
  if (!validateStrongPassword(password)) {
    setAuthMessage('رمز عبور قوی انتخاب کنید: حداقل ۱۲ نویسه شامل حرف، عدد و نماد.');
    document.getElementById('authPassword').focus();
    return;
  }
  const confirmPassword = document.getElementById('authConfirmPassword').value;
  if (password !== confirmPassword) {
    setAuthMessage('رمز عبور و تکرار آن یکسان نیستند.');
    document.getElementById('authConfirmPassword').focus();
    return;
  }
  if (password.length < 8) {
    setAuthMessage('رمز جدید معتبر نیست.');
    document.getElementById('authPassword').focus();
    return;
  }
  pendingAuthPassword = password;
  const sendButton = document.getElementById('authSendButton');
  const resendButton = document.getElementById('authResendButton');
  sendButton.disabled = true;
  resendButton.disabled = true;
  setAuthMessage('در حال ارسال کد پیامکی…');
  try {
    const { error } = await supabaseClient.auth.signInWithOtp({
      phone,
      options: { shouldCreateUser: phoneAuthMode === 'signup' }
    });
    if (error) throw error;
    authPhoneE164 = phone;
    document.getElementById('authPhoneGroup').style.display = 'none';
    document.getElementById('authPhonePasswordGroup').style.display = 'none';
    document.getElementById('authOtpGroup').style.display = 'grid';
    sendButton.style.display = 'none';
    document.getElementById('authVerifyButton').style.display = 'inline-block';
    resendButton.style.display = 'inline-block';
    document.getElementById('authCancelSetupButton').style.display = 'inline-block';
    setAuthMessage('کد پیامکی ارسال شد. پس از تأیید، رمز جدید روی حساب شما ثبت می‌شود.');
    startAuthResendCooldown();
    document.getElementById('authOtp').focus();
  } catch (error) {
    console.error('SMS sign-in request failed:', error);
    setAuthMessage('ارسال کد انجام نشد. شماره را بررسی کنید و کمی بعد دوباره تلاش کنید.');
    sendButton.disabled = false;
    resendButton.disabled = false;
  }
}

async function verifyAuthOtp() {
  const token = toEnglishDigits(document.getElementById('authOtp').value).replace(/\D/g, '');
  if (!authPhoneE164 || !/^\d{6}$/.test(token) || pendingAuthPassword.length < 8) {
    setAuthMessage('کد شش‌رقمی و رمز جدید معتبر را وارد کنید.');
    return;
  }
  const button = document.getElementById('authVerifyButton');
  button.disabled = true;
  setAuthMessage('در حال تأیید شماره و ثبت رمز…');
  try {
    const { data, error } = await supabaseClient.auth.verifyOtp({
      phone: authPhoneE164,
      token,
      type: 'sms'
    });
    if (error) throw error;
    if (!data.session) throw new Error('نشست ورود ایجاد نشد.');
    const { error: passwordError } = await supabaseClient.auth.updateUser({ password: pendingAuthPassword });
    if (passwordError) throw passwordError;
    const { data: sessionData } = await supabaseClient.auth.getSession();
    const session = sessionData?.session || data.session;
    pendingAuthPassword = '';
    setAuthMessage('شماره تأیید شد و رمز عبور شما با موفقیت ثبت شد.');
    updateAuthUI(session);
    openAccountDrawer();
  } catch (error) {
    console.error('SMS verification/password setup failed:', error);
    setAuthMessage(error.message || 'تأیید شماره یا ثبت رمز انجام نشد؛ دوباره تلاش کنید.');
  } finally {
    button.disabled = false;
  }
}

async function signOutAuth() {
  if (accountNotificationTimer) {
    clearInterval(accountNotificationTimer);
    accountNotificationTimer = null;
  }
  accountNotificationsCache = [];
  const { error } = await supabaseClient.auth.signOut();
  if (error) {
    showToast('خروج از حساب انجام نشد. دوباره تلاش کنید.');
    return;
  }
  updateAuthUI(null);
  if (isAccountPage) {
    window.location.replace('/');
    return;
  }
  closeModal('authModal');
  showToast('از حساب کاربری خارج شدید.');
}

function updateAuthUI(session) {
  const nextSession = session && session.user ? session : null;
  const previousUserId = currentAuthSession?.user?.id || null;
  const nextUserId = nextSession?.user?.id || null;
  const sameUser = Boolean(previousUserId && nextUserId && previousUserId === nextUserId);
  currentAuthSession = nextSession;
  if (!sameUser) {
    currentUserProfile = null;
    currentUserRole = 'user';
    profileReady = false;
    profileRequestId += 1;
    profileLoadingUserId = null;
  }
  const loggedIn = Boolean(currentAuthSession);
  const sellerPhone = document.getElementById("sellerPhone");
  const buyerPhoneLabel = document.getElementById("buyerPhoneLabel");
  if (sellerPhone) sellerPhone.value = loggedIn ? (session.user.phone || currentUserProfile?.mobile || "") : "";
  if (buyerPhoneLabel) buyerPhoneLabel.textContent = loggedIn ? (session.user.phone || "شماره تأییدشده ثبت نشده") : "پس از ورود نمایش داده می‌شود.";
  document.getElementById('authLoggedOut').style.display = loggedIn ? 'none' : 'block';
  document.getElementById('authLoggedIn').style.display = loggedIn ? 'block' : 'none';
  document.getElementById('accountButton').textContent = loggedIn ? 'حساب کاربری' : 'ورود / ثبت‌نام';
  const notificationWrap = document.getElementById("navNotificationWrap");
  if (notificationWrap) notificationWrap.style.display = loggedIn ? "inline-flex" : "none";
  const notificationPanel = document.getElementById("accountNotifications");
  const notificationTrigger = document.getElementById("notificationBell");
  if (!loggedIn) {
    if (notificationPanel) notificationPanel.hidden = true;
    if (notificationTrigger) {
      notificationTrigger.setAttribute("aria-expanded", "false");
      notificationTrigger.classList.remove("has-unread");
    }
  }
  if (loggedIn) {
    document.getElementById('authTitle').textContent = isAccountPage ? 'حساب کاربری زرین ماه' : 'حساب کاربری زرین ماه';
    const phone = session.user.phone || session.user.email || '';
    const masked = phone.length > 5 ? phone.slice(0, 4) + '••••' + phone.slice(-3) : 'کاربر واردشده';
    const userLabel = document.getElementById('authUserLabel');
    const roleBadge = document.getElementById('authRoleLabel');
    roleBadge.style.display = 'inline-flex';

    // A token refresh for the same user must not overwrite an already loaded profile.
    if (sameUser && currentUserProfile) {
      const roleLabel = ROLE_LABELS[currentUserRole] || ROLE_LABELS.user;
      roleBadge.textContent = 'نقش حساب: ' + roleLabel;
      roleBadge.dataset.role = currentUserRole;
      roleBadge.title = roleDescriptionText(currentUserRole);
      userLabel.textContent = profileReady
        ? `${currentUserProfile.full_name} · ${roleLabel} · ${phone}`
        : `تکمیل اطلاعات حساب · ${phone}`;
    } else {
      userLabel.textContent = `وارد حساب زرین ماه شده‌اید: ${masked}`;
      roleBadge.textContent = 'در حال بررسی نقش حساب…';
      roleBadge.dataset.role = '';
      loadCurrentProfile(session);
    }
    if (isAccountPage) openAccountDrawer();
  } else {
    profileRequestId += 1;
    closeModal('profileModal');
    if (isAccountPage) openAuthModal();
    setPhoneAuthMode('login');
    document.getElementById('authPhoneGroup').style.display = 'grid';
    document.getElementById('authPhonePasswordGroup').style.display = 'grid';
    document.getElementById('authOtpGroup').style.display = 'none';
    document.getElementById('authEmailMode').style.display = 'none';
    document.getElementById('authEmailModeEntry').style.display = 'none';
    document.getElementById('authSendButton').style.display = 'none';
    document.getElementById('authSendButton').disabled = false;
    document.getElementById('authVerifyButton').style.display = 'none';
    document.getElementById('authResendButton').style.display = 'none';
    document.getElementById('authOtp').value = '';
    document.getElementById('authRoleLabel').style.display = 'none';
    authPhoneE164 = '';
    clearInterval(authResendTimer);
  }
}

async function loadCurrentProfile(session = currentAuthSession) {
  if (!session?.access_token) return;
  const userId = session.user?.id;
  if (!userId || profileLoadingUserId === userId) return;
  if (profileReady && currentAuthSession?.user?.id === userId && currentUserProfile) return;
  const requestId = ++profileRequestId;
  profileLoadingUserId = userId;
  try {
    const response = await fetch('/api/profile-native', {
      method: 'GET',
      cache: 'no-store',
      headers: {
        'Accept': 'application/json',
        'Authorization': `Bearer ${session.access_token}`
      }
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.ok) throw new Error(result.error || 'دریافت پروفایل انجام نشد.');
    if (requestId !== profileRequestId || currentAuthSession?.user?.id !== session.user.id) return;
    currentUserProfile = result.profile || null;
    currentUserRole = result.role || 'user';
    syncStoreCitySelector();
    renderProducts(currentFilter);
    const roleBadge = document.getElementById('authRoleLabel');
    roleBadge.textContent = 'نقش حساب: ' + (ROLE_LABELS[currentUserRole] || ROLE_LABELS.user);
    roleBadge.dataset.role = currentUserRole;
    roleBadge.title = roleDescriptionText(currentUserRole);
    roleBadge.style.display = 'inline-flex';
    profileReady = Boolean(
      currentUserProfile &&
      currentUserProfile.is_active === true &&
      String(currentUserProfile.full_name || '').trim() &&
      /^[a-z0-9][a-z0-9_.-]{2,23}$/i.test(String(currentUserProfile.username || '')) &&
      String(currentUserProfile.address || '').trim().length >= 10 &&
      Boolean(majorCitiesByProvince[currentUserProfile.province]?.includes(currentUserProfile.city)) &&
      /^\d{10}$/.test(String(currentUserProfile.national_id || ''))
    );
    const label = document.getElementById('authUserLabel');
    const roleLabel = ROLE_LABELS[currentUserRole] || ROLE_LABELS.user;
    if (profileReady) {
      label.textContent = `${currentUserProfile.full_name} · ${roleLabel} · ${session.user.phone || session.user.email || ''}`;
      document.getElementById('profileUsername').value = currentUserProfile.username || '';
      document.getElementById('profileEmail').value = currentUserProfile.email || '';
      document.getElementById('profileFullName').value = currentUserProfile.full_name;
      const profilePhone = document.getElementById('profilePhone');
      const isStagingEmail = IS_ZARINMAH_STAGING && !session.user.phone && Boolean(session.user.email);
      profilePhone.value = session.user.phone || currentUserProfile.mobile || '';
      profilePhone.readOnly = !isStagingEmail;
      document.getElementById('profilePhoneHelp').textContent = isStagingEmail
        ? 'برای حساب آزمایشی، شماره تماس را وارد کنید. این شماره در Staging تأیید پیامکی نشده است.'
        : 'شماره موبایل تأییدشده حساب شماست؛ تغییر آن فقط با تأیید مجدد پیامکی ممکن است.';
      document.getElementById('sellerName').value = currentUserProfile.full_name;
      document.getElementById('sellerPhone').value = session.user.phone || currentUserProfile.mobile || '';
      document.getElementById('buyerName').value = currentUserProfile.full_name;
      closeModal('profileModal');
      loadAccountPanel();
    } else {
      label.textContent = `تکمیل اطلاعات حساب · ${session.user.phone || session.user.email || ''}`;
      document.getElementById('profileUsername').value = currentUserProfile?.username || '';
      document.getElementById('profileEmail').value = currentUserProfile?.email || session.user.email || '';
      document.getElementById('profileFullName').value = currentUserProfile?.full_name || '';
      setProfileLocation(currentUserProfile?.province || '', currentUserProfile?.city || '');
      document.getElementById('profileAddress').value = currentUserProfile?.address || '';
      document.getElementById('profileNationalId').value = currentUserProfile?.national_id || '';
      const profilePhone = document.getElementById('profilePhone');
      const isStagingEmail = IS_ZARINMAH_STAGING && !session.user.phone && Boolean(session.user.email);
      profilePhone.value = session.user.phone || currentUserProfile?.mobile || '';
      profilePhone.readOnly = !isStagingEmail;
      document.getElementById('profilePhoneHelp').textContent = isStagingEmail
        ? 'برای حساب آزمایشی، شماره تماس را وارد کنید. این شماره در Staging تأیید پیامکی نشده است.'
        : 'شماره موبایل تأییدشده حساب شماست؛ تغییر آن فقط با تأیید مجدد پیامکی ممکن است.';
      document.getElementById('profileMessage').textContent = currentUserProfile?.is_active === false
        ? 'حساب کاربری شما غیرفعال است؛ با پشتیبانی تماس بگیرید.'
        : 'برای فعال‌شدن امکانات حساب، نام، آدرس محل سکونت و کد ملی معتبر خود را تکمیل کنید.';
      document.getElementById('profileSubmit').disabled = currentUserProfile?.is_active === false;
      // Keep the user on the current page; show profile completion without forcing /account.
      document.getElementById('profileModal').classList.add('show');
      document.getElementById('profileModal').setAttribute('aria-hidden', 'false');
    }
  } catch (error) {
    console.error('Profile loading failed:', error);
    if (requestId === profileRequestId) {
      profileReady = false;
      showToast('دریافت اطلاعات حساب ناموفق بود؛ دوباره صفحه را تازه‌سازی کنید.');
    }
  } finally {
    if (profileLoadingUserId === userId) profileLoadingUserId = null;
  }
}

async function editUserProfile() {
  if (!currentAuthSession || !currentUserProfile) return openAuthModal();
  document.getElementById('profileTitle').textContent = 'ویرایش اطلاعات حساب';
  document.getElementById('profileSubmit').textContent = 'ذخیره تغییرات';
  document.getElementById('profileUsername').value = currentUserProfile.username || '';
  document.getElementById('profileEmail').value = currentUserProfile.email || currentAuthSession.user.email || '';
  document.getElementById('profileFullName').value = currentUserProfile.full_name || '';
  setProfileLocation(currentUserProfile.province || '', currentUserProfile.city || '');
  document.getElementById('profileAddress').value = currentUserProfile.address || '';
  document.getElementById('profileNationalId').value = currentUserProfile.national_id || '';
  const profilePhone = document.getElementById('profilePhone');
  const isStagingEmail = IS_ZARINMAH_STAGING && !currentAuthSession.user.phone && Boolean(currentAuthSession.user.email);
  profilePhone.value = currentAuthSession.user.phone || currentUserProfile.mobile || '';
  profilePhone.readOnly = !isStagingEmail;
  document.getElementById('profilePhoneHelp').textContent = isStagingEmail
    ? 'برای حساب آزمایشی، شماره تماس را وارد کنید. این شماره در Staging تأیید پیامکی نشده است.'
    : 'شماره موبایل تأییدشده حساب شماست؛ تغییر آن فقط با تأیید مجدد پیامکی ممکن است.';
  document.getElementById('profileMessage').textContent = isStagingEmail
    ? 'نام و شماره تماس را برای آزمایش Staging تکمیل کنید.'
    : 'نام و نام خانوادگی خود را ویرایش کنید. تغییر شماره موبایل نیازمند تأیید مجدد پیامکی است.';
  document.getElementById('profileModal').classList.add('show');
  document.getElementById('profileModal').setAttribute('aria-hidden', 'false');
}

async function saveUserProfile(event) {
  event.preventDefault();
  if (!currentAuthSession?.access_token) {
    showToast('ابتدا وارد حساب کاربری شوید.');
    return;
  }
  const username = document.getElementById('profileUsername').value.trim().toLowerCase();
  const email = document.getElementById('profileEmail').value.trim().toLowerCase();
  const fullName = document.getElementById('profileFullName').value.trim().replace(/\s+/g, ' ');
  const province = profileProvinceSelect.value;
  const city = profileCitySelect.value;
  const address = document.getElementById('profileAddress').value.trim();
  const nationalId = document.getElementById('profileNationalId').value
    .replace(/[۰-۹٠-٩]/g, digit => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit) >= 0 ? '۰۱۲۳۴۵۶۷۸۹'.indexOf(digit) : '٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/\D/g, '');
  const isStagingEmail = IS_ZARINMAH_STAGING && !currentAuthSession.user.phone && Boolean(currentAuthSession.user.email);
  const profilePhone = document.getElementById('profilePhone');
  const contactPhone = isStagingEmail ? normalizeIranPhone(profilePhone.value) : '';
  if (isStagingEmail && !contactPhone) {
    document.getElementById('profileMessage').textContent = 'شماره موبایل معتبر وارد کنید؛ مانند 09123456789.';
    profilePhone.focus();
    return;
  }
  if (!/^[a-z0-9][a-z0-9_.-]{2,23}$/.test(username)) {
    document.getElementById('profileMessage').textContent = 'نام کاربری باید ۳ تا ۲۴ نویسه و با حروف انگلیسی، عدد، نقطه، خط تیره یا زیرخط باشد.';
    document.getElementById('profileUsername').focus();
    return;
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    document.getElementById('profileMessage').textContent = 'نشانی ایمیل معتبر وارد کنید یا کادر آن را خالی بگذارید.';
    document.getElementById('profileEmail').focus();
    return;
  }
  if (fullName.split(' ').length < 2 || fullName.length < 5) {
    document.getElementById('profileMessage').textContent = 'نام و نام خانوادگی کامل را وارد کنید.';
    return;
  }
  if (!majorCitiesByProvince[province]?.includes(city)) {
    document.getElementById('profileMessage').textContent = 'استان و شهر محل سکونت را انتخاب کنید.';
    profileProvinceSelect.focus();
    return;
  }
  if (address.length < 10) {
    document.getElementById('profileMessage').textContent = 'نشانی دقیق محل سکونت را وارد کنید.';
    document.getElementById('profileAddress').focus();
    return;
  }
  if (!/^\d{10}$/.test(nationalId) || /^([0-9])\1{9}$/.test(nationalId)) {
    document.getElementById('profileMessage').textContent = 'کد ملی باید ۱۰ رقم معتبر باشد.';
    document.getElementById('profileNationalId').focus();
    return;
  }
  const nationalSum = nationalId.slice(0, 9).split('').reduce((sum, digit, index) => sum + Number(digit) * (10 - index), 0);
  const nationalRemainder = nationalSum % 11;
  const nationalCheck = nationalRemainder < 2 ? nationalRemainder : 11 - nationalRemainder;
  if (nationalCheck !== Number(nationalId[9])) {
    document.getElementById('profileMessage').textContent = 'کد ملی واردشده معتبر نیست؛ آن را بررسی کنید.';
    document.getElementById('profileNationalId').focus();
    return;
  }
  const button = document.getElementById('profileSubmit');
  button.disabled = true;
  button.textContent = 'در حال ذخیره…';
  document.getElementById('profileMessage').textContent = 'در حال ثبت اطلاعات…';
  try {
    const response = await fetch('/api/profile-native', {
      method: 'POST',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Authorization': `Bearer ${currentAuthSession.access_token}`
      },
      body: JSON.stringify({ username, email, full_name: fullName, province, city, address, national_id: nationalId, ...(isStagingEmail ? { mobile: contactPhone } : {}) })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.ok) throw new Error(result.error || 'ذخیره پروفایل ناموفق بود.');
    if (result.preview) {
      document.getElementById('profileMessage').textContent = 'اعتبارسنجی موفق بود؛ در محیط Preview ذخیره واقعی غیرفعال است.';
      showToast('آزمایش فرم موفق بود؛ اطلاعات ذخیره نشد.');
      return;
    }
    currentUserProfile = result.profile;
    profileReady = true;
    document.getElementById('sellerName').value = fullName;
    document.getElementById('buyerName').value = fullName;
    document.getElementById('sellerPhone').value = currentAuthSession.user.phone || result.profile?.mobile || '';
    document.getElementById('authUserLabel').textContent = `${fullName} · ${currentUserRole === 'admin' ? 'مدیر اصلی' : 'کاربر'} · ${currentAuthSession.user.phone || currentAuthSession.user.email || ''}`;
    closeModal('profileModal');
    showToast('اطلاعات حساب با موفقیت ذخیره شد.');
  } catch (error) {
    document.getElementById('profileMessage').textContent = error.message || 'ذخیره اطلاعات انجام نشد.';
  } finally {
    button.disabled = false;
    button.textContent = 'ذخیره و ادامه';
  }
}

document.getElementById('profileForm').addEventListener('submit', saveUserProfile);

let accountDataCache = null;
let accountLoading = false;
let editingListingId = null;
let accountNotificationsCache = [];
let accountNotificationTimer = null;
let accountNotificationsLoading = false;
const accountQueryState = {
  listings_page: 1,
  requests_page: 1,
  listings_status: "active",
  requests_status: "active",
  listings_search: "",
  requests_search: ""
};

let adminMembersLoaded = false;
let adminDashboardLoaded = false;
let adminWorkspaceHome = null;

async function openAdminWorkspace() {
  if (!currentAuthSession?.access_token || !canOpenAdminWorkspace()) {
    showToast("این بخش برای نقش کاربری شما فعال نیست.");
    return;
  }
  if (!document.querySelector("#authLoggedIn .account-panel")) return;
  closeModal("authModal");
  const workspace = document.getElementById("adminWorkspace");
  workspace.classList.add("show");
  workspace.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
  if (canManageListings()) {
    if (!accountDataCache) await loadAccountPanel();
    const panels = [["accountAdmin","adminWorkspaceListings"],["accountRequests","adminWorkspaceRequests"]];
    panels.forEach(([panelId,targetId]) => {
      const panel=document.getElementById(panelId), target=document.getElementById(targetId);
      if(panel && target) {
        target.appendChild(panel);
        panel.style.display = "block";
      }
    });
    accountQueryState.listings_status = "active";
    accountQueryState.requests_status = "active";
    accountQueryState.listings_page = 1;
    accountQueryState.requests_page = 1;
    await loadAccountPanel();
  }
  document.querySelectorAll("[data-admin-workspace-tab]").forEach(button => {
    const tab = button.dataset.adminWorkspaceTab;
    const allowed = isSuperAdmin()
      || (canManageListings() && tab !== "members" && tab !== "storage" && tab !== "slogans" && tab !== "payments")
      || (canManageMembers() && tab === "members");
    button.hidden = !allowed;
  });
  showAdminWorkspaceTab(isSuperAdmin() ? "overview" : canManageListings() ? "all" : "members");
  if (canManageMembers()) loadAdminMembers();
}


let heroBannerIndex=0,heroBannerTimer=null;
function showHeroBanner(n){const a=[...document.querySelectorAll("#heroBannerTrack .hero-banner-slide")];if(!a.length)return;heroBannerIndex=(n+a.length)%a.length;a.forEach((x,i)=>x.classList.toggle("active",i===heroBannerIndex));document.querySelectorAll("#heroBannerDots button").forEach((x,i)=>x.classList.toggle("active",i===heroBannerIndex));}
function changeHeroBanner(n){showHeroBanner(heroBannerIndex+n);if(heroBannerTimer)clearInterval(heroBannerTimer);heroBannerTimer=setInterval(()=>showHeroBanner(heroBannerIndex+1),5000);}
async function loadPublicBanners(){const hero=document.getElementById("heroBanner");const track=document.getElementById("heroBannerTrack");const dots=document.getElementById("heroBannerDots");hero.classList.remove("is-ready");track.innerHTML="";dots.innerHTML="";if(heroBannerTimer){clearInterval(heroBannerTimer);heroBannerTimer=null;}try{const r=await fetch("/api/banners-native",{method:"GET",cache:"no-store",headers:{Accept:"application/json"}});const d=await r.json();if(!r.ok||!d.ok||!Array.isArray(d.banners)||!d.banners.length)return;const esc=x=>String(x||"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));const bannerTitle=b=>{const t=String(b.title||"").trim();return ["بنر زرین ماه","بنر زرین‌ماه"].includes(t)?"":t;};track.innerHTML=d.banners.map((b,i)=>{const title=bannerTitle(b);return '<a class="hero-banner-slide '+(i===0?'active':'')+'" href="'+(String(b.target_url||"#products").startsWith("http")||String(b.target_url||"").startsWith("#")?esc(b.target_url):"#products")+'"><img src="'+esc(b.image_url)+'" alt="'+esc(title)+'">'+(title?'<span class="hero-banner-caption">'+esc(title)+'</span>':'')+'</a>';}).join("");dots.innerHTML=d.banners.map((b,i)=>'<button class="'+(i===0?'active':'')+'" onclick="showHeroBanner('+i+')"></button>').join("");heroBannerIndex=0;hero.classList.add("is-ready");if(d.banners.length>1)heroBannerTimer=setInterval(()=>showHeroBanner(heroBannerIndex+1),5000);}catch(e){console.warn("دریافت بنرهای صفحه اصلی ناموفق بود:",e);}}
async function loadAdminBanners(){const box=document.getElementById("adminWorkspaceBanners");box.innerHTML='<h3>مدیریت بنرها</h3><p>در حال دریافت…</p>';try{const r=await fetch("/api/banners-native?admin=1",{cache:"no-store",headers:{Authorization:"Bearer "+currentAuthSession.access_token,Accept:"application/json"}});const d=await r.json();if(!r.ok||!d.ok)throw Error(d.error||"دریافت ناموفق");window.adminBannerCache=d.banners||[];box.innerHTML='<h3>مدیریت بنرهای صفحه اصلی</h3><form id="adminBannerForm" class="admin-banner-form" onsubmit="saveAdminBanner(event)"><input type="hidden" name="banner_id"><label>عنوان بنر (اختیاری)<input name="title" placeholder="در صورت تمایل عنوان بنر را وارد کنید"></label><label>لینک مقصد<input name="target_url" placeholder="#products"></label><label>تصویر بنر<input type="file" name="banner_image" accept="image/jpeg,image/png,image/webp"></label><label>ترتیب نمایش<input type="number" name="sort_order" value="0"></label><label>وضعیت انتشار<select name="is_active"><option value="true">فعال</option><option value="false">غیرفعال</option></select></label><div class="banner-crop-guide"><strong>اندازه استاندارد پوستر سایت: ۱۹۲۰ × ۱۰۸۰ پیکسل (نسبت ۱۶:۹)</strong><p>هنگام طراحی بنر جدید، فایل را با همین اندازه بسازید. عنوان بنر کاملاً اختیاری است؛ اگر کادر عنوان خالی باشد، هیچ نوشته‌ای روی تصویر نمایش داده نمی‌شود. عکس به‌صورت خودکار برای قاب ۱۶:۹ آماده می‌شود و می‌توانید در پیش‌نمایش آن را تنظیم کنید.</p></div><div class="admin-banner-preview" id="adminBannerPreview"><div class="banner-crop-window"><img alt="پیش‌نمایش نهایی بنر"></div><span>پیش‌نمایش واقعی بنر · خروجی نهایی ۱۹۲۰×۱۰۸۰ پیکسل</span><div class="banner-crop-controls"><label>نحوه نمایش<select id="bannerFitMode" onchange="updateBannerCropPreview()"><option value="contain">جا دادن کامل عکس داخل کادر (بدون برش)</option><option value="cover">پر کردن کادر (با برش لبه‌ها)</option></select></label><label>بزرگ‌نمایی <span class="banner-crop-zoom-value" id="bannerCropZoomValue">۱۰۰٪</span><input type="range" id="bannerCropZoom" min="25" max="250" step="1" value="100" oninput="updateBannerCropPreview()"></label><label>جابه‌جایی افقی <input type="range" id="bannerCropX" min="0" max="100" value="50" oninput="updateBannerCropPreview()"></label><label>جابه‌جایی عمودی <input type="range" id="bannerCropY" min="0" max="100" value="50" oninput="updateBannerCropPreview()"></label><button type="button" onclick="resetBannerCrop()">تنظیم خودکار</button></div></div><div class="banner-form-actions"><button id="adminBannerSaveButton" type="submit">ذخیره بنر</button><button type="button" onclick="resetAdminBannerForm()">فرم جدید</button><span id="adminBannerFeedback" role="status" aria-live="polite"></span></div></form><div class="admin-banner-list">'+window.adminBannerCache.map(b=>'<article class="admin-banner-card"><img src="'+b.image_url+'"><div class="body"><b>'+(String(b.title||"").trim()&&!["بنر زرین ماه","بنر زرین‌ماه"].includes(String(b.title).trim())?b.title:"بدون عنوان")+'</b><p>'+(b.is_active?'فعال':'غیرفعال')+' · '+b.sort_order+'</p><button type="button" onclick="editAdminBanner('+b.id+')">ویرایش</button> <button type="button" onclick="deleteAdminBanner('+b.id+')">حذف</button></div></article>').join("")+'</div>';const imageInput=box.querySelector('[name="banner_image"]');if(imageInput)imageInput.addEventListener("change",()=>previewAdminBannerImage(imageInput));}catch(e){box.textContent=e.message||"خطا";}}
function resetAdminBannerForm(){const f=document.getElementById("adminBannerForm");if(!f)return;f.reset();f.elements.banner_id.value="";window.bannerEditingImageUrl="";const p=document.getElementById("adminBannerPreview");if(p){p.classList.remove("show");p.querySelector("img").removeAttribute("src");if(window.bannerCropObjectUrl){URL.revokeObjectURL(window.bannerCropObjectUrl);window.bannerCropObjectUrl=null;}}resetBannerCrop();const m=document.getElementById("adminBannerFeedback");if(m)m.textContent="";}
function previewAdminBannerImage(input){const file=input.files&&input.files[0],p=document.getElementById("adminBannerPreview");if(!p)return;if(!file){p.classList.remove("show");return;}const img=p.querySelector("img");if(window.bannerCropObjectUrl)URL.revokeObjectURL(window.bannerCropObjectUrl);window.bannerCropObjectUrl=URL.createObjectURL(file);img.onload=()=>{p.classList.add("show");updateBannerCropPreview();};img.onerror=()=>{p.classList.remove("show");document.getElementById("adminBannerFeedback").textContent="نمایش این فایل ممکن نیست؛ لطفاً تصویر دیگری انتخاب کنید.";};img.src=window.bannerCropObjectUrl;resetBannerCrop();}
function updateBannerCropPreview(){const img=document.querySelector("#adminBannerPreview img");if(!img)return;const x=Number(document.getElementById("bannerCropX")?.value??50),y=Number(document.getElementById("bannerCropY")?.value??50),zoom=Number(document.getElementById("bannerCropZoom")?.value??100),mode=document.getElementById("bannerFitMode")?.value||"contain";img.style.position="absolute";img.style.inset="0";img.style.width="100%";img.style.height="100%";img.style.minWidth="0";img.style.minHeight="0";img.style.maxWidth="none";img.style.objectFit=mode;img.style.objectPosition="50% 50%";img.style.transform="scale("+Math.max(.25,Math.min(2.5,zoom/100))+")";img.style.transformOrigin=x+"% "+y+"%";const value=document.getElementById("bannerCropZoomValue");if(value)value.textContent=zoom.toLocaleString("fa-IR")+"٪";const zoomControl=document.getElementById("bannerCropZoom");if(zoomControl)zoomControl.disabled=false;const xControl=document.getElementById("bannerCropX"),yControl=document.getElementById("bannerCropY");if(xControl)xControl.disabled=false;if(yControl)yControl.disabled=false;}
function resetBannerCrop(){const x=document.getElementById("bannerCropX"),y=document.getElementById("bannerCropY"),z=document.getElementById("bannerCropZoom"),mode=document.getElementById("bannerFitMode");if(x)x.value=50;if(y)y.value=50;if(z)z.value=100;if(mode)mode.value="contain";updateBannerCropPreview();}
async function compressBannerImage(file){if(!file||!file.type.startsWith("image/"))throw Error("لطفاً یک تصویر معتبر انتخاب کنید.");let source,sourceWidth,sourceHeight,cleanup=()=>{};if(window.createImageBitmap){source=await createImageBitmap(file);sourceWidth=source.width;sourceHeight=source.height;cleanup=()=>source.close();}else{const url=URL.createObjectURL(file);try{source=await new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(Error("خواندن تصویر ممکن نشد؛ لطفاً فایل دیگری انتخاب کنید."));image.src=url;});sourceWidth=source.naturalWidth;sourceHeight=source.naturalHeight;cleanup=()=>URL.revokeObjectURL(url);}catch(error){URL.revokeObjectURL(url);throw error;}}
const targetW=1920,targetH=1080,mode=document.getElementById("bannerFitMode")?.value||"cover",zoom=Number(document.getElementById("bannerCropZoom")?.value||100)/100,x=Number(document.getElementById("bannerCropX")?.value??50)/100,y=Number(document.getElementById("bannerCropY")?.value??50)/100,canvas=document.createElement("canvas");canvas.width=targetW;canvas.height=targetH;const ctx=canvas.getContext("2d");if(!ctx){cleanup();throw Error("آماده‌سازی تصویر در این مرورگر ممکن نیست.");}ctx.fillStyle="#15130f";ctx.fillRect(0,0,targetW,targetH);const baseScale=(mode==="contain"?Math.min(targetW/sourceWidth,targetH/sourceHeight):Math.max(targetW/sourceWidth,targetH/sourceHeight))*zoom,dw=sourceWidth*baseScale,dh=sourceHeight*baseScale,dx=(targetW-dw)*x,dy=(targetH-dh)*y;ctx.drawImage(source,dx,dy,dw,dh);cleanup();for(let q=.9;q>=.48;q-=.06){const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",q));if(blob&&blob.size<=1400*1024)return new File([blob],file.name.replace(/\\.[^.]+$/,"")+".jpg",{type:"image/jpeg",lastModified:Date.now()});}throw Error("حجم تصویر پس از آماده‌سازی هنوز زیاد است؛ تصویر دیگری انتخاب کنید.");}function editAdminBanner(id){const b=window.adminBannerCache.find(x=>String(x.id)===String(id)),f=document.getElementById("adminBannerForm");if(!b||!f)return;f.elements.banner_id.value=b.id;f.elements.title.value=(["بنر زرین ماه","بنر زرین‌ماه"].includes(String(b.title||"").trim())?"":(b.title||""));f.elements.target_url.value=b.target_url||"";f.elements.sort_order.value=b.sort_order;f.elements.is_active.value=String(!!b.is_active);window.bannerEditingImageUrl=b.image_url||"";const p=document.getElementById("adminBannerPreview");if(p&&b.image_url){const img=p.querySelector("img");img.onload=()=>{p.classList.add("show");updateBannerCropPreview();};img.src=b.image_url;}resetBannerCrop();document.getElementById("adminBannerFeedback").textContent="تصویر فعلی در کادر نمایش داده شد؛ با بزرگ‌نمایی و جابه‌جایی تنظیمش کنید یا عکس جدید انتخاب کنید.";document.getElementById("adminBannerForm").scrollIntoView({behavior:"smooth",block:"start"});}
async function saveAdminBanner(e){e.preventDefault();const f=e.currentTarget,btn=document.getElementById("adminBannerSaveButton"),msg=document.getElementById("adminBannerFeedback");const file=f.elements.banner_image.files[0];if(!f.elements.banner_id.value&&!file){msg.textContent="برای بنر جدید، تصویر انتخاب کنید.";return;}btn.disabled=true;btn.textContent="در حال آماده‌سازی تصویر…";msg.textContent=file?"در حال فشرده‌سازی تصویر و ارسال…":"در حال ذخیره تغییرات…";try{const fd=new FormData(f);if(file){const optimized=await compressBannerImage(file);fd.set("banner_image",optimized,optimized.name);}const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),120000);let r;try{r=await fetch("/api/banners-native",{method:"POST",headers:{Authorization:"Bearer "+currentAuthSession.access_token},body:fd,signal:controller.signal});}finally{clearTimeout(timer);}const d=await r.json().catch(()=>({}));if(!r.ok||!d.ok)throw Error(d.error||"ذخیره بنر ناموفق بود.");msg.textContent="بنر با موفقیت ذخیره شد.";await loadAdminBanners();await loadPublicBanners();}catch(x){msg.textContent=x.name==="AbortError"?"زمان ارسال تصویر تمام شد؛ اتصال را بررسی و دوباره تلاش کنید.":(x.message||"ذخیره بنر ناموفق بود.");}finally{btn.disabled=false;btn.textContent="ذخیره بنر";}}
async function deleteAdminBanner(id){if(!confirm("این بنر حذف شود؟"))return;try{const r=await fetch("/api/banners-native",{method:"DELETE",headers:{Authorization:"Bearer "+currentAuthSession.access_token,"Content-Type":"application/json"},body:JSON.stringify({banner_id:id})}),d=await r.json();if(!r.ok||!d.ok)throw Error(d.error||"حذف ناموفق");await loadAdminBanners();await loadPublicBanners();}catch(e){showToast(e.message||"خطا");}}

let adminSloganPreviewItems = [
  { first:"درخشش طلا،", second:"با خیال آسوده" },
  { first:"زیبایی ماندگار،", second:"برای انتخابی هوشمندانه" },
  { first:"خرید و فروش طلا،", second:"شفاف و ساده" },
  { first:"هر انتخابی،", second:"به درخشش زرین ماه" },
  { first:"طلای دلخواهت،", second:"با آگاهی انتخاب کن" }
];
let adminSloganPreviewIndex = 0;
let adminSloganDuration = 5;
let adminSloganMode = "rotate";
let adminToplineText = "زرین ماه؛ انتخابی درخشان برای خرید و فروش طلا";
let adminSlogansLoaded = false;
async function loadAdminSlogans(){
  if(!currentAuthSession?.access_token) throw new Error("برای دریافت تنظیمات وارد حساب مدیر کل شوید.");
  const response=await fetch(LISTINGS_API+"?action=admin_site_slogans",{cache:"no-store",headers:{Authorization:"Bearer "+currentAuthSession.access_token}});
  const data=await response.json().catch(()=>({}));
  if(!response.ok||!data.ok) throw new Error(data.error||"دریافت شعارها ناموفق بود.");
  const settings=data.settings||{};
  if(Array.isArray(settings.slogans)&&settings.slogans.length) adminSloganPreviewItems=settings.slogans.map(x=>({first:String(x.first||""),second:String(x.second||"")}));
  adminToplineText=String(settings.topline||adminToplineText);
  adminSloganDuration=Number(settings.duration)||5;
  adminSloganMode=settings.mode||"rotate";
  adminSloganPreviewIndex=0;
  adminSlogansLoaded=true;
}
function renderAdminSlogansPreview(){
  const box=document.getElementById("adminWorkspaceSlogans");
  if(!box)return;
  const item=adminSloganPreviewItems[adminSloganPreviewIndex]||adminSloganPreviewItems[0];
  box.innerHTML=`
    <h3 style="color:var(--gold);margin:0 0 8px">مدیریت شعارهای صفحه اصلی</h3>
    <p class="slogan-preview-note">تغییرات را می‌توانید ابتدا در پیش‌نمایش بررسی کنید؛ برای ثبت دائمی در سایت، دکمه «ذخیره همه تغییرات» را بزنید. دسترسی این بخش فقط برای مدیر کل است.</p>
    <div class="slogan-preview-grid">
      <section class="slogan-editor-card">
        <h3>متن‌های چرخشی کنار پوستر</h3>
        <label>خط اول<input id="adminSloganFirst" maxlength="70" value="${escapeSloganText(item.first)}" oninput="updateAdminSloganLivePreview()"></label>
        <label>خط دوم با تأکید طلایی<input id="adminSloganSecond" maxlength="70" value="${escapeSloganText(item.second)}" oninput="updateAdminSloganLivePreview()"></label>
        <div class="slogan-line-row">
          <label>مدت نمایش هر شعار<select id="adminSloganDuration"><option value="4" ${adminSloganDuration===4?"selected":""}>۴ ثانیه</option><option value="5" ${adminSloganDuration===5?"selected":""}>۵ ثانیه</option><option value="6" ${adminSloganDuration===6?"selected":""}>۶ ثانیه</option><option value="8" ${adminSloganDuration===8?"selected":""}>۸ ثانیه</option><option value="10" ${adminSloganDuration===10?"selected":""}>۱۰ ثانیه</option></select></label>
          <label>حالت نمایش<select id="adminSloganMode"><option value="rotate" ${adminSloganMode==="rotate"?"selected":""}>چرخش خودکار</option><option value="fixed" ${adminSloganMode==="fixed"?"selected":""}>نمایش ثابت</option><option value="off" ${adminSloganMode==="off"?"selected":""}>خاموش</option></select></label>
        </div>
        <div class="slogan-preview-actions">
          <button type="button" class="primary" onclick="addAdminSloganPreviewItem()">افزودن شعار</button>
          <button type="button" onclick="saveAdminSloganPreviewItem()">اعمال در پیش‌نمایش</button>
        </div>
        <div class="slogan-demo-list" id="adminSloganDemoList">${adminSloganPreviewItems.map((x,i)=>`<div class="slogan-demo-row"><span><strong>${escapeSloganText(x.first)}</strong><br>${escapeSloganText(x.second)}</span><small>${i+1} · <a href="#" onclick="selectAdminSloganPreviewItem(${i});return false" style="color:var(--gold)">ویرایش</a> · <a href="#" onclick="removeAdminSloganPreviewItem(${i});return false" style="color:#d99a90">حذف</a></small></div>`).join("")}</div>
      </section>
      <section class="slogan-live-card">
        <h3>پیش‌نمایش کنار پوستر</h3>
        <div class="slogan-live-stage">
          <span class="eyebrow">زیبایی ماندگار، انتخاب هوشمندانه</span>
          <h2 id="adminSloganLiveHeading">${escapeSloganText(item.first)}<span>${escapeSloganText(item.second)}</span></h2>
          <p>در زرین ماه، محصولات طلا را بررسی کن و برای خرید یا فروش اقدام کن.</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap"><span style="font-size:10px;padding:7px 10px;border-radius:8px;background:#c9a34f;color:#17130c">مشاهده محصولات</span><span style="font-size:10px;padding:7px 10px;border:1px solid #c9a34f;border-radius:8px;color:#f2d98e">قصد فروش طلا داری؟</span></div>
        </div>
        <div class="slogan-preview-actions">
          <button type="button" onclick="cycleAdminSloganPreview(-1)">شعار قبلی</button>
          <button type="button" onclick="cycleAdminSloganPreview(1)">شعار بعدی</button>
        </div>
        <p style="font-size:11px;color:var(--muted);line-height:1.9;margin:12px 0 0">پوستر اصلی، قاب تصویر، اسلایدر بنر و عنوان اختیاری روی تصویر در این مدیریت دخالتی ندارند و بدون تغییر باقی می‌مانند.</p>
      </section>
    </div>
    <section class="slogan-editor-card" style="margin-top:16px">
      <h3>شعار نوار بالایی سایت</h3>
      <label>متن نوار بالا<input id="adminToplineSlogan" maxlength="110" value="${escapeSloganText(adminToplineText)}"></label>
      <p style="font-size:11px;color:var(--muted);line-height:1.8">این قسمت مستقل از شعارهای چرخشی کنار پوستر است. جلوه فعلی طلایی و ستاره‌های دو طرف حفظ می‌شوند.</p>
      <div class="slogan-preview-actions"><button type="button" onclick="previewToplineSlogan()">پیش‌نمایش متن نوار</button></div>
      <p id="adminToplinePreview" style="color:var(--gold);font-size:13px;margin:10px 0 0">زرین ماه؛ انتخابی درخشان برای خرید و فروش طلا</p>
    </section>
    <div class="slogan-preview-actions" style="justify-content:flex-start;margin-top:16px"><button type="button" class="primary" id="saveAdminSloganSettingsButton" onclick="saveAdminSloganSettings()">ذخیره همه تغییرات</button><span id="adminSloganSaveStatus" style="font-size:11px;color:var(--muted)"></span></div>`;
}
function escapeSloganText(value){return String(value||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function updateAdminSloganLivePreview(){const first=document.getElementById("adminSloganFirst")?.value||"",second=document.getElementById("adminSloganSecond")?.value||"",heading=document.getElementById("adminSloganLiveHeading");if(heading)heading.innerHTML=escapeSloganText(first)+"<span>"+escapeSloganText(second)+"</span>";}
function selectAdminSloganPreviewItem(i){if(!adminSloganPreviewItems[i])return;adminSloganPreviewIndex=i;renderAdminSlogansPreview();}
function cycleAdminSloganPreview(step){adminSloganPreviewIndex=(adminSloganPreviewIndex+step+adminSloganPreviewItems.length)%adminSloganPreviewItems.length;renderAdminSlogansPreview();}
function addAdminSloganPreviewItem(){adminSloganPreviewItems.push({first:"شعار تازه،",second:"جمله تبلیغاتی شما"});adminSloganPreviewIndex=adminSloganPreviewItems.length-1;renderAdminSlogansPreview();}
function saveAdminSloganPreviewItem(){const first=document.getElementById("adminSloganFirst")?.value.trim(),second=document.getElementById("adminSloganSecond")?.value.trim();if(!first||!second){showToast("هر دو خط شعار را وارد کنید.");return;}adminSloganPreviewItems[adminSloganPreviewIndex]={first,second};renderAdminSlogansPreview();showToast("در پیش‌نمایش اعمال شد؛ برای ثبت نهایی ذخیره همه تغییرات را بزنید.");}
async function saveAdminSloganSettings(){
  if(!isSuperAdmin()||!currentAuthSession?.access_token){showToast("فقط مدیر کل می‌تواند شعارها را ذخیره کند.");return;}
  const status=document.getElementById("adminSloganSaveStatus"),button=document.getElementById("saveAdminSloganSettingsButton");
  const topline=document.getElementById("adminToplineSlogan")?.value.trim()||"";
  const duration=Number(document.getElementById("adminSloganDuration")?.value||5);
  const mode=document.getElementById("adminSloganMode")?.value||"rotate";
  if(!topline){showToast("متن نوار بالایی را وارد کنید.");return;}
  if(!adminSloganPreviewItems.length||adminSloganPreviewItems.some(x=>!x.first.trim()||!x.second.trim())){showToast("همه شعارها باید هر دو خط را داشته باشند.");return;}
  const fd=new FormData();fd.set("action","admin_site_slogans_save");fd.set("slogans_json",JSON.stringify(adminSloganPreviewItems));fd.set("topline",topline);fd.set("duration",String(duration));fd.set("mode",mode);
  if(button){button.disabled=true;button.textContent="در حال ذخیره…";}if(status)status.textContent="در حال ثبت تنظیمات…";
  try{const response=await fetch(LISTINGS_API,{method:"POST",headers:{Authorization:"Bearer "+currentAuthSession.access_token},body:fd});const data=await response.json().catch(()=>({}));if(!response.ok||!data.ok)throw new Error(data.error||"ذخیره تنظیمات ناموفق بود.");
    adminToplineText=topline;adminSloganDuration=duration;adminSloganMode=mode;heroSlogans=adminSloganPreviewItems.map(x=>[x.first,x.second]);heroToplineText=topline;heroSloganDurationMs=duration*1000;heroSloganMode=mode;applyHeroSlogans();applyToplineText();
    if(status)status.textContent="تنظیمات با موفقیت ذخیره شد.";showToast("شعارها با موفقیت ذخیره شدند.");
  }catch(error){if(status)status.textContent=error.message||"ذخیره انجام نشد.";showToast(error.message||"ذخیره شعارها ناموفق بود.");}
  finally{if(button){button.disabled=false;button.textContent="ذخیره همه تغییرات";}}
}
function removeAdminSloganPreviewItem(i){if(adminSloganPreviewItems.length<=1){showToast("حداقل یک شعار باید باقی بماند.");return;}adminSloganPreviewItems.splice(i,1);adminSloganPreviewIndex=Math.min(adminSloganPreviewIndex,adminSloganPreviewItems.length-1);renderAdminSlogansPreview();}
function previewToplineSlogan(){const input=document.getElementById("adminToplineSlogan"),out=document.getElementById("adminToplinePreview");if(input&&out)out.textContent=input.value.trim()||"پیش‌نمایش خالی است";}

let heroSlogans=[
  ["درخشش طلا،","با خیال آسوده"],
  ["زیبایی ماندگار،","برای انتخابی هوشمندانه"],
  ["خرید و فروش طلا،","شفاف و ساده"],
  ["هر انتخابی،","به درخشش زرین ماه"],
  ["طلای دلخواهت،","با آگاهی انتخاب کن"]
];
let heroSloganDurationMs=5000,heroSloganMode="rotate",heroToplineText="زرین ماه؛ انتخابی درخشان برای خرید و فروش طلا",heroSloganTimer=null;
function applyToplineText(){const node=document.querySelector(".topline span");if(node)node.textContent=heroToplineText;}
function applyHeroSlogans(){const heading=document.getElementById("heroSlogan"),first=document.getElementById("heroSloganLine1"),second=document.getElementById("heroSloganLine2");if(!heading||!first||!second)return;const list=Array.isArray(heroSlogans)&&heroSlogans.length?heroSlogans:[["درخشش طلا،","با خیال آسوده"]];first.textContent=list[0][0];second.textContent=list[0][1];heading.style.display=heroSloganMode==="off"?"none":"";}
async function loadPublicSiteSlogans(){try{const response=await fetch(LISTINGS_API+"?action=site_slogans",{cache:"no-store"});const data=await response.json();if(!response.ok||!data.ok)return;const settings=data.settings||{};if(Array.isArray(settings.slogans)&&settings.slogans.length)heroSlogans=settings.slogans.map(x=>[String(x.first||""),String(x.second||"")]);heroToplineText=String(settings.topline||heroToplineText);heroSloganDurationMs=(Number(settings.duration)||5)*1000;heroSloganMode=settings.mode||"rotate";applyToplineText();applyHeroSlogans();}catch(error){console.warn("دریافت شعارهای صفحه اصلی ناموفق بود:",error);}}
function initHeroSlogans(){
  const heading=document.getElementById("heroSlogan"),first=document.getElementById("heroSloganLine1"),second=document.getElementById("heroSloganLine2");
  if(!heading||!first||!second)return;
  if(heroSloganTimer){clearInterval(heroSloganTimer);heroSloganTimer=null;}
  applyHeroSlogans();
  if(heroSloganMode!=="rotate"||heroSlogans.length<2||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  let index=0;heroSloganTimer=setInterval(()=>{index=(index+1)%heroSlogans.length;heading.classList.add("slogan-changing");setTimeout(()=>{first.textContent=heroSlogans[index][0];second.textContent=heroSlogans[index][1];heading.classList.remove("slogan-changing");},320);},heroSloganDurationMs);
}
document.addEventListener("DOMContentLoaded",()=>{loadPublicBanners();loadPublicSiteSlogans().finally(initHeroSlogans);});


let adminSellerPackages=[];
function renderAdminSellerPackages(){
  const host=document.getElementById("adminSellerPackages");if(!host)return;host.replaceChildren();
  const wrap=makeElement("div","");
  const tableWrap=makeElement("div","");tableWrap.style.overflowX="auto";
  const table=makeElement("table","admin-package-table");
  const head=document.createElement("thead"),hr=document.createElement("tr");
  ["نام طرح","قیمت","سقف آگهی فعال","مدت اعتبار","وضعیت","عملیات"].forEach(v=>hr.appendChild(makeElement("th","",v)));
  head.appendChild(hr);table.appendChild(head);
  const body=document.createElement("tbody");
  adminSellerPackages.forEach((plan,index)=>{
    const tr=document.createElement("tr");
    [plan.name,Number(plan.price_toman).toLocaleString("fa-IR")+" تومان",Number(plan.listing_limit).toLocaleString("fa-IR"),Number(plan.duration_days).toLocaleString("fa-IR")+" روز",plan.active?"فعال":"غیرفعال"].forEach(v=>tr.appendChild(makeElement("td","",v)));
    const actions=makeElement("td","");
    const edit=makeElement("button","account-action","ویرایش");edit.type="button";edit.addEventListener("click",()=>editAdminSellerPackage(index));
    const toggle=makeElement("button","account-action",plan.active?"غیرفعال‌کردن":"فعال‌کردن");toggle.type="button";toggle.addEventListener("click",()=>{adminSellerPackages[index].active=!adminSellerPackages[index].active;renderAdminSellerPackages();});
    const del=makeElement("button","account-action danger","حذف");del.type="button";del.addEventListener("click",()=>{if(confirm("این طرح از فهرست خریدهای جدید حذف شود؟ سفارش‌ها و اشتراک‌های قبلی باقی می‌مانند.")){adminSellerPackages.splice(index,1);renderAdminSellerPackages();}});
    actions.append(edit,toggle,del);tr.appendChild(actions);body.appendChild(tr);
  });
  if(!adminSellerPackages.length){const tr=document.createElement("tr"),td=makeElement("td","","هنوز طرحی تعریف نشده است.");td.colSpan=6;tr.appendChild(td);body.appendChild(tr);}
  table.appendChild(body);tableWrap.appendChild(table);wrap.appendChild(tableWrap);
  const add=makeElement("button","btn btn-outline","＋ افزودن طرح فروشندگان");add.type="button";add.style.marginTop="12px";add.addEventListener("click",addAdminSellerPackage);wrap.appendChild(add);
  const hint=makeElement("p","account-summary","برای ثبت تغییرات، دکمه «ذخیره تعرفه‌ها و طرح‌ها» را در بخش تعرفه عادی بزنید. حذف طرح، اشتراک‌های قبلی را لغو نمی‌کند.");
  wrap.appendChild(hint);host.appendChild(wrap);
}
function addAdminSellerPackage(){
  const name=prompt("نام طرح جدید؟");if(!name||!name.trim())return;
  const price=Number(prompt("قیمت به تومان؟","350000")),limit=Number(prompt("حداکثر آگهی فعال؟","15")),days=Number(prompt("مدت اعتبار به روز؟","30"));
  if(!Number.isSafeInteger(price)||price<=0||!Number.isSafeInteger(limit)||limit<1||!Number.isSafeInteger(days)||days<1){showToast("مقادیر طرح معتبر نیست.");return;}
  const base=name.trim().toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/g,"-").replace(/^-|-$/g,"").slice(0,20)||"plan";
  let code=base.replace(/[^a-z0-9_-]/g,"")||"plan";if(adminSellerPackages.some(p=>p.code===code))code=code+"-"+Date.now().toString().slice(-5);
  adminSellerPackages.push({code,name:name.trim(),price_toman:price,listing_limit:limit,duration_days:days,active:true});renderAdminSellerPackages();
}
function editAdminSellerPackage(index){
  const p=adminSellerPackages[index];if(!p)return;
  const name=prompt("نام طرح",p.name);if(name===null)return;
  const price=Number(prompt("قیمت به تومان",p.price_toman)),limit=Number(prompt("حداکثر آگهی فعال",p.listing_limit)),days=Number(prompt("مدت اعتبار به روز",p.duration_days));
  if(!name.trim()||!Number.isSafeInteger(price)||price<=0||!Number.isSafeInteger(limit)||limit<1||!Number.isSafeInteger(days)||days<1){showToast("مقادیر طرح معتبر نیست.");return;}
  adminSellerPackages[index]={...p,name:name.trim(),price_toman:price,listing_limit:limit,duration_days:days};renderAdminSellerPackages();
}

async function loadAdminPayments() {
  const box=document.getElementById("adminWorkspacePayments");
  if(!box||!currentAuthSession?.access_token||!isSuperAdmin())return;
  box.replaceChildren(makeElement("p","account-empty","در حال دریافت تعرفه‌ها و پرداخت‌ها…"));
  try{
    const headers={Authorization:"Bearer "+currentAuthSession.access_token,Accept:"application/json"};
    const pair=await Promise.all([
      fetch(LISTINGS_API+"?action=admin_payment_settings",{cache:"no-store",headers}),
      fetch(LISTINGS_API+"?action=admin_payments",{cache:"no-store",headers})
    ]);
    const settings=await pair[0].json().catch(()=>({}));
    const paymentData=await pair[1].json().catch(()=>({}));
    if(!pair[0].ok||!settings.ok)throw new Error(settings.error||"دریافت تنظیمات پرداخت ناموفق بود.");
    if(!pair[1].ok||!paymentData.ok)throw new Error(paymentData.error||"دریافت فهرست پرداخت‌ها ناموفق بود.");
    const p=settings.payment||{},t=settings.tariff||{};
    box.innerHTML =
      '<h3 class="admin-members-title">مدیریت تعرفه و پرداخت فروشندگان</h3>'+
      '<p class="account-summary">تمام تغییرات این بخش فقط با دسترسی مدیرکل ذخیره می‌شود. درگاه بانکی فعلاً غیرفعال است و روش فعلی کارت‌به‌کارت خواهد بود.</p>'+
      '<section class="admin-members-section"><h4 class="admin-overview-subtitle">تعرفه آگهی‌های عادی</h4>'+
      '<form id="adminTariffSettingsForm" class="admin-payment-form">'+
      '<label>تعداد آگهی رایگان هر فروشنده<input id="adminFreeQuota" name="free_listing_quota" type="number" min="0" max="100" required></label>'+
      '<label>هزینه هر آگهی پس از سهمیه (تومان)<input id="adminListingFee" name="listing_price_toman" type="number" min="0" required></label>'+
      '<label>مدت نمایش آگهی (روز)<input id="adminListingDays" name="listing_duration_days" type="number" min="1" max="365" required></label>'+
      '<div class="full"><button class="btn" type="submit">ذخیره تعرفه‌ها</button></div></form></section>'+
      '<section class="admin-members-section"><h4 class="admin-overview-subtitle">طرح‌های اشتراکی فروشندگان</h4>'+
      '<div id="adminSellerPackages"></div></section>'+
      '<section class="admin-members-section"><h4 class="admin-overview-subtitle">اطلاعات کارت‌به‌کارت</h4>'+
      '<form id="adminManualPaymentForm" class="admin-payment-form">'+
      '<label>وضعیت دریافت پرداخت<select id="adminPaymentEnabled" name="enabled"><option value="false">غیرفعال</option><option value="true">فعال</option></select></label>'+
      '<label>مهلت ارسال رسید (ساعت)<input id="adminReceiptDeadline" name="receipt_deadline_hours" type="number" min="1" max="168" required></label>'+
      '<label>شماره کارت ۱۶ رقمی<input id="adminCardNumber" name="card_number" inputmode="numeric" maxlength="19" autocomplete="off"></label>'+
      '<label>نام صاحب کارت<input id="adminCardOwner" name="card_owner" maxlength="100"></label>'+
      '<label class="full">توضیحات برای پرداخت‌کننده<textarea id="adminPaymentInstructions" name="instructions" maxlength="700"></textarea></label>'+
      '<div class="full"><button class="btn" type="submit">ذخیره اطلاعات کارت و وضعیت پرداخت</button></div></form>'+
      '<p class="account-summary">درگاه بانکی در این مرحله متصل نیست. فعال‌سازی آن به اتصال و آزمایش جداگانه نیاز دارد.</p></section>'+
      '<section class="admin-members-section"><h4 class="admin-overview-subtitle">رسیدهای پرداخت و بررسی مدیر</h4>'+
      '<div id="adminPaymentOrders" class="admin-payment-list"></div></section>'+
      '<section class="admin-members-section"><h4 class="admin-overview-subtitle">مدیریت اشتراک‌های فعال و قبلی</h4>'+
      '<div id="adminSellerSubscriptions" class="admin-payment-list"></div></section>';
    adminSellerPackages=Array.isArray(t.packages)?t.packages.map(p=>({...p})):[];renderAdminSellerPackages();
    document.getElementById("adminFreeQuota").value=Number(t.free_listing_quota??3);
    document.getElementById("adminListingFee").value=Number(t.listing_price_toman??25000);
    document.getElementById("adminListingDays").value=Number(t.listing_duration_days??30);
    document.getElementById("adminPaymentEnabled").value=p.enabled===true?"true":"false";
    document.getElementById("adminReceiptDeadline").value=Number(p.receipt_deadline_hours??24);
    document.getElementById("adminCardNumber").value=String(p.card_number||"");
    document.getElementById("adminCardOwner").value=String(p.card_owner||"");
    document.getElementById("adminPaymentInstructions").value=String(p.instructions||"");
    document.getElementById("adminTariffSettingsForm").addEventListener("submit",saveAdminTariffSettings);
    document.getElementById("adminManualPaymentForm").addEventListener("submit",saveAdminPaymentSettings);
    renderAdminPaymentOrders(paymentData.payments||[]);
    renderAdminSellerSubscriptions(paymentData.subscriptions||[]);
  }catch(error){box.replaceChildren(makeElement("p","account-empty",error.message||"دریافت اطلاعات پرداخت ناموفق بود."));}
}

async function saveAdminTariffSettings(event){
  event.preventDefault();if(!currentAuthSession?.access_token||!isSuperAdmin())return;
  const form=event.currentTarget,fd=new FormData(form);fd.set("action","admin_tariff_settings_save");fd.set("packages_json",JSON.stringify(adminSellerPackages));
  const button=form.querySelector('button[type="submit"]');button.disabled=true;button.textContent="در حال ذخیره…";
  try{const response=await fetch(LISTINGS_API,{method:"POST",headers:{Authorization:"Bearer "+currentAuthSession.access_token},body:fd});const result=await response.json().catch(()=>({}));if(!response.ok||!result.ok)throw new Error(result.error||"ذخیره تعرفه ناموفق بود.");showToast(result.message||"تعرفه ذخیره شد.");await loadAdminPayments();}
  catch(error){showToast(error.message||"ذخیره تعرفه ناموفق بود.");}
  finally{button.disabled=false;button.textContent="ذخیره تعرفه‌ها";}
}

async function saveAdminPaymentSettings(event){
  event.preventDefault();if(!currentAuthSession?.access_token||!isSuperAdmin())return;
  const form=event.currentTarget,fd=new FormData(form);fd.set("action","admin_payment_settings_save");
  const button=form.querySelector('button[type="submit"]');button.disabled=true;button.textContent="در حال ذخیره…";
  try{const response=await fetch(LISTINGS_API,{method:"POST",headers:{Authorization:"Bearer "+currentAuthSession.access_token},body:fd});const result=await response.json().catch(()=>({}));if(!response.ok||!result.ok)throw new Error(result.error||"ذخیره اطلاعات کارت ناموفق بود.");showToast(result.message||"اطلاعات کارت ذخیره شد.");await loadAdminPayments();}
  catch(error){showToast(error.message||"ذخیره اطلاعات کارت ناموفق بود.");}
  finally{button.disabled=false;button.textContent="ذخیره اطلاعات کارت و وضعیت پرداخت";}
}

function renderAdminPaymentOrders(rows){
  const box=document.getElementById("adminPaymentOrders");if(!box)return;box.replaceChildren();
  if(!rows.length){box.appendChild(makeElement("p","account-empty","هنوز سفارش پرداختی ثبت نشده است."));return;}
  rows.forEach(order=>{
    const card=makeElement("article","admin-payment-card"),customer=order.customer||{};
    card.appendChild(makeElement("strong","","سفارش #"+order.id+" · "+(order.purpose==="package_purchase"?(order.package_name||"بسته فروشنده"):"هزینه ثبت آگهی")));
    card.appendChild(makeElement("p","","کاربر: "+(customer.full_name||"نامشخص")+" · "+(customer.mobile||"شماره ثبت‌نشده")));
    card.appendChild(makeElement("p","","مبلغ: "+Number(order.amount_toman||0).toLocaleString("fa-IR")+" تومان · وضعیت: "+paymentStatusLabel(order.status)));
    card.appendChild(makeElement("p","","ثبت: "+formatRequestDateTime(order.created_at)+(order.tracking_code?" · پیگیری: "+order.tracking_code:"")));
    if(order.payer_name)card.appendChild(makeElement("p","","پرداخت‌کننده: "+order.payer_name));
    if(order.rejection_reason)card.appendChild(makeElement("p","","علت رد قبلی: "+order.rejection_reason));
    if(order.receipt_url){const link=makeElement("a","","مشاهده رسید بانکی (لینک امن ۱۵ دقیقه‌ای)");link.href=order.receipt_url;link.target="_blank";link.rel="noopener noreferrer";card.appendChild(link);}
    if(order.status==="under_review"){
      const actions=makeElement("div","admin-payment-actions");
      const approve=makeElement("button","btn","تأیید پرداخت");approve.type="button";approve.addEventListener("click",()=>adminReviewPayment(order.id,"approve"));
      const reject=makeElement("button","account-action danger","رد رسید");reject.type="button";reject.addEventListener("click",()=>adminReviewPayment(order.id,"reject"));
      actions.append(approve,reject);card.appendChild(actions);
    }
    box.appendChild(card);
  });
}

function renderAdminSellerSubscriptions(rows){
  const box=document.getElementById("adminSellerSubscriptions");if(!box)return;box.replaceChildren();
  if(!rows.length){box.appendChild(makeElement("p","account-empty","هنوز اشتراکی فعال نشده است."));return;}
  rows.forEach(sub=>{
    const card=makeElement("article","admin-payment-card"),customer=sub.customer||{};
    card.appendChild(makeElement("strong","","اشتراک "+(sub.package_name||"فروشنده")+" · #"+sub.id));
    card.appendChild(makeElement("p","","فروشنده: "+(customer.full_name||"نامشخص")+" · "+(customer.mobile||"شماره ثبت‌نشده")));
    card.appendChild(makeElement("p","","سقف آگهی: "+Number(sub.listing_limit||0).toLocaleString("fa-IR")+" · مبلغ: "+Number(sub.price_toman||0).toLocaleString("fa-IR")+" تومان"));
    card.appendChild(makeElement("p","","شروع: "+formatRequestDateTime(sub.starts_at)+" · پایان: "+formatRequestDateTime(sub.ends_at)));
    card.appendChild(makeElement("p","","وضعیت: "+(sub.status==="active"&&new Date(sub.ends_at).getTime()>Date.now()?"فعال":sub.status==="cancelled"?"لغوشده":"منقضی‌شده")));
    const actions=makeElement("div","admin-payment-actions");
    const extend=makeElement("button","account-action","تمدید اشتراک");extend.type="button";extend.addEventListener("click",()=>adminManageSellerSubscription(sub.id,"extend"));
    const cancel=makeElement("button","account-action danger","لغو اشتراک");cancel.type="button";cancel.disabled=sub.status!=="active";cancel.addEventListener("click",()=>adminManageSellerSubscription(sub.id,"cancel"));
    actions.append(extend,cancel);card.appendChild(actions);box.appendChild(card);
  });
}
async function adminManageSellerSubscription(id,action){
  if(!isSuperAdmin()||!currentAuthSession?.access_token)return;
  let days=30;
  if(action==="extend"){days=Number(prompt("چند روز به اشتراک اضافه شود؟","30"));if(!Number.isSafeInteger(days)||days<1||days>365)return showToast("مدت تمدید باید بین ۱ تا ۳۶۵ روز باشد.");}
  else if(!confirm("اشتراک این فروشنده لغو شود؟"))return;
  const fd=new FormData();fd.set("action","admin_seller_subscription_action");fd.set("subscription_id",String(id));fd.set("subscription_action",action);fd.set("days",String(days));
  try{const response=await fetch(LISTINGS_API,{method:"POST",headers:{Authorization:"Bearer "+currentAuthSession.access_token},body:fd});const result=await response.json().catch(()=>({}));if(!response.ok||!result.ok)throw new Error(result.error||"مدیریت اشتراک انجام نشد.");showToast(result.message||"اشتراک به‌روزرسانی شد.");await loadAdminPayments();await loadAccountPanel();}
  catch(error){showToast(error.message||"مدیریت اشتراک ناموفق بود.");}
}

async function adminReviewPayment(orderId,action){
  if(!isSuperAdmin()||!currentAuthSession?.access_token)return;
  let reason="";
  if(action==="approve"){if(!confirm("پرداخت این سفارش تأیید شود؟"))return;}
  else{reason=prompt("دلیل رد رسید را وارد کنید:")||"";if(reason.trim().length<4)return showToast("برای رد رسید، دلیل کوتاهی وارد کنید.");}
  const fd=new FormData();fd.set("action","admin_payment_review");fd.set("payment_order_id",String(orderId));fd.set("review_action",action);fd.set("rejection_reason",reason);
  try{const response=await fetch(LISTINGS_API,{method:"POST",headers:{Authorization:"Bearer "+currentAuthSession.access_token},body:fd});const result=await response.json().catch(()=>({}));if(!response.ok||!result.ok)throw new Error(result.error||"ثبت نتیجه بررسی ناموفق بود.");showToast(result.message||"وضعیت پرداخت تغییر کرد.");await loadAdminPayments();await loadAccountPanel();}
  catch(error){showToast(error.message||"بررسی پرداخت ناموفق بود.");}
}

async function showAdminWorkspaceTab(tab) {
  if (!canOpenAdminWorkspace()) return;
  const listingTab = ["all","pending","published","sold","rejected","deleted"].includes(tab);
  document.getElementById("adminWorkspace")?.classList.toggle("requests-compact", tab === "requests");
  if (listingTab && !canManageListings()) return;
  if (tab === "requests" && !canManageListings()) return;
  if (tab === "members" && !canManageMembers()) return;
  if (tab === "storage" && !isSuperAdmin()) return;
  if (tab === "overview" && !isSuperAdmin()) return;
  if (tab === "banners" && !isSuperAdmin()) return;
  if (tab === "slogans" && !isSuperAdmin()) return;
  if (tab === "payments" && !isSuperAdmin()) return;
  const listingTabs = ["all","pending","published","sold","rejected","deleted","archive"];
  const panels = ["overview","listings","requests","members","storage","banners","slogans","payments"];
  panels.forEach(name => {
    const panel=document.getElementById("adminWorkspace"+name[0].toUpperCase()+name.slice(1));
    if(panel) panel.style.display = (name === "listings" && listingTabs.includes(tab)) || name === tab ? "block" : "none";
  });
  const listingsBox = document.getElementById("accountAdmin");
  const requestsBox = document.getElementById("accountRequests");
  if (listingsBox) listingsBox.style.display = listingTabs.includes(tab) ? "block" : "none";
  if (requestsBox) requestsBox.style.display = tab === "requests" ? "block" : "none";
  document.querySelectorAll("[data-admin-workspace-tab]").forEach(button => {
    button.classList.toggle("active", button.dataset.adminWorkspaceTab === tab);
  });
  if (listingTabs.includes(tab)) {
    const nextStatus = tab === "all" ? "active" : tab;
    if (accountQueryState.listings_status !== nextStatus) {
      accountQueryState.listings_status = nextStatus;
      accountQueryState.listings_page = 1;
      await loadAccountPanel();
      // loadAccountPanel restores the regular account tab state; re-show the
      // management workspace listing panel after its data has been refreshed.
      const refreshedListingsBox = document.getElementById("accountAdmin");
      const refreshedWorkspaceListings = document.getElementById("adminWorkspaceListings");
      if (refreshedListingsBox) refreshedListingsBox.style.display = "block";
      if (refreshedWorkspaceListings) refreshedWorkspaceListings.style.display = "block";
    }
  } else if (tab === "overview") {
    await loadAdminDashboardStats();
  } else if (tab === "members") {
    loadAdminMembers();
  } else if (tab === "storage") {
    const box = document.getElementById("adminWorkspaceStorage");
    await loadAdminStorageUsage(box);
  } else if (tab === "payments") { await loadAdminPayments(); } else if (tab === "banners") { await loadAdminBanners(); } else if (tab === "slogans") { try { await loadAdminSlogans(); renderAdminSlogansPreview(); } catch(error) { const box=document.getElementById("adminWorkspaceSlogans"); if(box)box.innerHTML='<p class="slogan-preview-note">'+escapeSloganText(error.message||"دریافت شعارها ناموفق بود.")+'</p><button type="button" onclick="showAdminWorkspaceTab(\'slogans\')">تلاش دوباره</button>'; } }
}

function closeAdminWorkspace() {
  const accountPanel = document.querySelector("#authLoggedIn .account-panel");
  if (accountPanel) {
    ["accountRequests", "accountAdmin"].forEach(id => {
      const panel = document.getElementById(id);
      if (panel) accountPanel.appendChild(panel);
    });
  }
  document.getElementById("adminWorkspace").classList.remove("show", "requests-compact");
  document.getElementById("adminWorkspace").setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
  if (currentAuthSession) openAccountDrawer();
  showAccountTab("listings");
}

function toggleNotificationPanel() {
  const panel = document.getElementById("accountNotifications");
  const trigger = document.getElementById("notificationBell");
  if (!panel || !trigger) return;
  const opening = panel.hidden;
  panel.hidden = !opening;
  trigger.setAttribute("aria-expanded", String(opening));
  if (opening) loadAccountNotifications();
}

function toggleAccountPanelNotifications() {
  const panel = document.getElementById("accountPanelNotifications");
  const trigger = document.getElementById("accountNotificationTrigger");
  if (!panel || !trigger) return;
  const opening = panel.hidden;
  panel.hidden = !opening;
  trigger.setAttribute("aria-expanded", String(opening));
  if (opening) loadAccountNotifications();
}

function renderAccountNotifications(data) {
  const panels = [
    document.getElementById("accountNotifications"),
    document.getElementById("accountPanelNotifications")
  ].filter(Boolean);
  const unreadCount = Number(data.unread_count || 0);
  accountNotificationsCache = Array.isArray(data.notifications) ? data.notifications : [];
  const countText = unreadCount > 99 ? "۹۹+" : unreadCount.toLocaleString("fa-IR");
  ["notificationBadge", "accountNotificationBadge"].forEach(id => {
    const badge = document.getElementById(id);
    if (!badge) return;
    badge.textContent = countText;
    badge.hidden = unreadCount <= 0;
  });
  const bell = document.getElementById("notificationBell");
  if (bell) bell.classList.toggle("has-unread", unreadCount > 0);
  const panelTrigger = document.getElementById("accountNotificationTrigger");
  if (panelTrigger) panelTrigger.classList.toggle("has-unread", unreadCount > 0);
  ["notificationReadAll", "accountPanelNotificationReadAll"].forEach(id => {
    const button = document.getElementById(id);
    if (button) button.style.display = unreadCount > 0 ? "inline-block" : "none";
  });
  panels.forEach(panel => {
    panel.replaceChildren();
    const isNavPanel = panel.id === "accountNotifications";
    if (isNavPanel) {
      const head = makeElement("div", "nav-notification-menu-head");
      head.appendChild(makeElement("strong", "", "اعلان‌های شما"));
      const readAll = document.createElement("button");
      readAll.className = "account-notification-readall";
      readAll.type = "button";
      readAll.textContent = "خواندن همه";
      readAll.style.display = unreadCount > 0 ? "inline-block" : "none";
      readAll.addEventListener("click", markAllNotificationsRead);
      head.appendChild(readAll);
      panel.appendChild(head);
    }
    if (!accountNotificationsCache.length) {
      panel.appendChild(makeElement("p", "account-empty", "هنوز اعلانی برای شما ثبت نشده است."));
      return;
    }
    accountNotificationsCache.forEach(item => {
      const button = makeElement("button", "account-notification-item" + (item.read_at ? "" : " unread"));
      button.type = "button";
      button.appendChild(makeElement("strong", "", item.title || "اعلان زرین ماه"));
      button.appendChild(makeElement("span", "", item.message || ""));
      const created = item.created_at ? new Date(item.created_at).toLocaleString("fa-IR") : "";
      button.appendChild(makeElement("small", "", created));
      button.addEventListener("click", () => openNotificationRequest(item));
      panel.appendChild(button);
    });
  });
}

async function loadAccountNotifications() {
  if (!currentAuthSession?.access_token || accountNotificationsLoading) return;
  accountNotificationsLoading = true;
  try {
    const response = await fetch(LISTINGS_API + "?action=notifications", {
      cache: "no-store",
      headers: { "Accept": "application/json", "Authorization": `Bearer ${currentAuthSession.access_token}` }
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.ok) throw new Error(result.error || "دریافت اعلان‌ها ناموفق بود.");
    if (currentAuthSession?.user?.id !== accountDataCache?.profile?.id) return;
    renderAccountNotifications(result);
  } catch (error) {
    [document.getElementById("accountNotifications"), document.getElementById("accountPanelNotifications")].forEach(panel => {
      if (panel && !panel.hidden) panel.replaceChildren(makeElement("p", "account-empty", error.message || "دریافت اعلان‌ها ناموفق بود."));
    });
  } finally {
    accountNotificationsLoading = false;
  }
}

async function setNotificationRead(action, notificationId) {
  if (!currentAuthSession?.access_token) return;
  const body = new FormData();
  body.append("action", action);
  if (notificationId) body.append("notification_id", String(notificationId));
  const response = await fetch(LISTINGS_API, {
    method: "POST",
    headers: { "Authorization": `Bearer ${currentAuthSession.access_token}` },
    body
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.ok) throw new Error(result.error || "به‌روزرسانی اعلان انجام نشد.");
  await loadAccountNotifications();
}

async function markAllNotificationsRead() {
  try {
    await setNotificationRead("mark_all_notifications_read");
  } catch (error) {
    showToast(error.message || "به‌روزرسانی اعلان‌ها ناموفق بود.");
  }
}

async function openNotificationRequest(item) {
  try {
    if (!item.read_at) await setNotificationRead("mark_notification_read", item.id);
    const panel = document.getElementById("accountNotifications");
    const trigger = document.getElementById("notificationBell");
    if (panel) panel.hidden = true;
    if (trigger) trigger.setAttribute("aria-expanded", "false");
    openAccountDrawer();
    showAccountTab("requests");
    const requests = document.getElementById("accountRequests");
    if (requests) requests.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    showToast(error.message || "بازکردن اعلان انجام نشد.");
  }
}

function startAccountNotificationPolling() {
  if (accountNotificationTimer) clearInterval(accountNotificationTimer);
  accountNotificationTimer = setInterval(() => {
    if (currentAuthSession) loadAccountNotifications();
  }, 60000);
}

function showAccountTab(tab) {
  const panels = { profile:"accountProfile", listings:"accountListings", requests:"accountRequests", payments:"accountPayments", packages:"accountPackages", support:"accountSupport", admin:"accountAdmin" };
  Object.entries(panels).forEach(([name,id]) => {
    const panel = document.getElementById(id);
    const button = document.querySelector(`[data-account-tab="${name}"]`);
    if (panel) panel.style.display = name === tab ? "grid" : "none";
    if (button) button.classList.toggle("active", name === tab);
  });
  if (tab === "admin" && !canManageMembers()) { showAccountTab("profile"); return; }
  if (tab === "profile") renderAccountProfile();
  if (tab === "packages" && accountDataCache) renderSellerPackages(accountDataCache);
  if (tab === "admin" && !adminMembersLoaded) loadAdminMembers();
}

function accountActionButton(label, action, id, kind = "listing", danger = false) {
  const button = makeElement("button", danger ? "account-action danger" : "account-action", label);
  button.type = "button";
  button.addEventListener("click", () => runAccountAction(kind, action, id));
  return button;
}

function accountStatusLabel(status) {
  return ({
    all: "همه وضعیت‌ها", active: "جاری و نیازمند پیگیری", archive: "بایگانی", pending: "در انتظار پاسخ فروشنده",
    approved: "تأییدشده؛ آماده پرداخت", paid: "پرداخت‌شده",
    published: "منتشرشده", sold: "فروخته‌شده", deleted: "حذف‌شده",
    rejected: "ردشده", expired: "منقضی‌شده", forwarded: "بررسی‌شده"
  })[status] || status;
}

let accountServerTimeOffsetMs = 0;
let accountDeadlineTimer = null;

function formatRequestDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("fa-IR", {
    timeZone: "Asia/Tehran", dateStyle: "short", timeStyle: "short"
  }).format(date);
}

function renderRequestDeadline(item) {
  const box = makeElement("div", "account-deadline");
  box.appendChild(makeElement("small", "", "مهلت پرداخت"));
  if (item.seller_approved_at) {
    box.appendChild(makeElement("span", "account-deadline-approved", "تأیید فروشنده: " + formatRequestDateTime(item.seller_approved_at) + " · تهران"));
  }
  if (!item.expires_at) {
    box.appendChild(makeElement("strong", "", "۶ ساعت پس از تأیید فروشنده"));
    return box;
  }
  const expiry = new Date(item.expires_at);
  if (Number.isNaN(expiry.getTime())) return box;
  box.dataset.requestDeadline = "true";
  box.dataset.expiresAt = expiry.toISOString();
  box.appendChild(makeElement("strong", "account-deadline-countdown", "در حال محاسبه…"));
  box.appendChild(makeElement("span", "", "پرداخت تا: " + formatRequestDateTime(expiry) + " · به وقت تهران"));
  return box;
}

function updateAccountDeadlines() {
  const now = Date.now() + accountServerTimeOffsetMs;
  document.querySelectorAll("[data-request-deadline='true']").forEach(box => {
    const expiry = new Date(box.dataset.expiresAt).getTime();
    const countdown = box.querySelector(".account-deadline-countdown");
    if (!Number.isFinite(expiry) || !countdown) return;
    const remaining = Math.max(0, Math.floor((expiry - now) / 1000));
    if (remaining <= 0) {
      box.classList.add("is-expired");
      countdown.textContent = "مهلت پرداخت به پایان رسیده";
      const payButton = box.closest(".account-item")?.querySelector("[data-expiry-pay-button]");
      if (payButton) {
        payButton.disabled = true;
        payButton.textContent = "مهلت پرداخت تمام شده";
      }
      return;
    }
    const days = Math.floor(remaining / 86400);
    const hours = Math.floor((remaining % 86400) / 3600);
    const minutes = Math.floor((remaining % 3600) / 60);
    const seconds = remaining % 60;
    const parts = [];
    if (days) parts.push(days.toLocaleString("fa-IR") + " روز");
    if (days || hours) parts.push(hours.toLocaleString("fa-IR") + " ساعت");
    parts.push(minutes.toLocaleString("fa-IR") + " دقیقه");
    parts.push(seconds.toLocaleString("fa-IR") + " ثانیه");
    countdown.textContent = parts.join(" و ");
    box.classList.remove("is-expired");
  });
}

function startAccountDeadlineClock(serverNow) {
  const serverTimestamp = new Date(serverNow || "").getTime();
  accountServerTimeOffsetMs = Number.isFinite(serverTimestamp) ? serverTimestamp - Date.now() : 0;
  if (accountDeadlineTimer) clearInterval(accountDeadlineTimer);
  updateAccountDeadlines();
  accountDeadlineTimer = setInterval(updateAccountDeadlines, 1000);
}

function appendAccountToolbar(box, kind, pagination) {
  const isListings = kind === "listings";
  const searchKey = isListings ? "listings_search" : "requests_search";
  const statusKey = isListings ? "listings_status" : "requests_status";
  const pageKey = isListings ? "listings_page" : "requests_page";
  const toolbar = makeElement("div", "account-toolbar");
  const search = document.createElement("input");
  search.type = "search";
  search.maxLength = 80;
  search.placeholder = isListings ? "جست‌وجوی عنوان، فروشنده یا موبایل" : "جست‌وجوی خریدار، موبایل یا توضیحات";
  search.value = accountQueryState[searchKey];
  search.setAttribute("aria-label", search.placeholder);
  const status = document.createElement("select");
  status.setAttribute("aria-label", "فیلتر وضعیت");
  const options = isListings
    ? [["active","آگهی‌های جاری"],["archive","بایگانی آگهی‌ها"],["all","همه آگهی‌ها"],["pending","در انتظار بررسی"],["published","منتشرشده"],["sold","فروخته‌شده"],["rejected","ردشده"],["deleted","حذف‌شده"]]
    : [["active","درخواست‌های جاری"],["archive","بایگانی درخواست‌ها"],["all","همه درخواست‌ها"],["pending","در انتظار پاسخ"],["approved","آماده پرداخت"],["paid","پرداخت‌شده"],["rejected","ردشده"],["expired","منقضی‌شده"],["forwarded","بررسی‌شده"]];
  options.forEach(([value,label]) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    status.appendChild(option);
  });
  status.value = pagination.status || "all";
  const apply = makeElement("button", "account-action", "جست‌وجو");
  apply.type = "button";
  const runSearch = () => {
    accountQueryState[searchKey] = search.value.trim();
    accountQueryState[statusKey] = status.value;
    accountQueryState[pageKey] = 1;
    loadAccountPanel();
  };
  apply.addEventListener("click", runSearch);
  search.addEventListener("keydown", event => { if (event.key === "Enter") runSearch(); });
  status.addEventListener("change", () => {
    accountQueryState[statusKey] = status.value;
    accountQueryState[pageKey] = 1;
    loadAccountPanel();
  });
  toolbar.append(search, status, apply);
  box.appendChild(toolbar);
}

function appendAccountPagination(box, kind, pagination) {
  const nav = makeElement("div", "account-pagination");
  const pageKey = kind === "listings" ? "listings_page" : "requests_page";
  const totalPages = Math.max(1, Number(pagination.total_pages) || 1);
  const page = Math.min(totalPages, Math.max(1, Number(pagination.page) || 1));
  const previous = makeElement("button", "", kind === "requests" ? "۱۶ درخواست قبلی" : "قبلی");
  previous.type = "button";
  previous.disabled = page <= 1;
  previous.addEventListener("click", () => {
    accountQueryState[pageKey] = page - 1;
    loadAccountPanel();
  });
  const next = makeElement("button", "", kind === "requests" ? "۱۶ درخواست بعدی" : "بعدی");
  next.type = "button";
  next.disabled = page >= totalPages;
  next.addEventListener("click", () => {
    accountQueryState[pageKey] = page + 1;
    loadAccountPanel();
  });
  nav.classList.toggle("account-pagination-requests", kind === "requests");
  nav.append(previous, makeElement("span", "", `صفحه ${page.toLocaleString("fa-IR")} از ${totalPages.toLocaleString("fa-IR")} · ${(Number(pagination.total) || 0).toLocaleString("fa-IR")} مورد`), next);
  box.appendChild(nav);
}

function renderListingCards(box, items, admin, listingManager = false) {
  const staff = admin || listingManager;
  if (!items.length) {
    box.appendChild(makeElement("p", "account-empty", "موردی با این شرایط پیدا نشد."));
    return;
  }
  items.forEach(item => {
    const card = makeElement("div", staff ? "account-item admin-listing-card" : "account-item");
    const title = makeElement("strong", "", `آگهی #${item.id} · ${item.title || item.product_type || "محصول طلا"}`);
    const weightSummary = item.weight == null || item.weight === ""
      ? "وزن اعلام نشده"
      : `${item.weight} ${item.weight_unit === "soot" || item.weight_unit === "سوت" ? "سوت" : "گرم"}`;
    const placeSummary = [item.province, item.city].filter(Boolean).join("، ");
    const statusValue = item.deleted_at ? "deleted" : item.status;
    const statusLabel = item.deleted_at ? "حذف‌شده" : accountStatusLabel(item.status);
    if (staff) {
      const heading = makeElement("div", "admin-listing-heading");
      heading.append(title);
      const statusBadge = makeElement("span", `admin-listing-status ${["pending","published","sold","rejected","deleted"].includes(statusValue) ? statusValue : ""}`, statusLabel);
      heading.append(statusBadge);
      card.append(heading);
      card.appendChild(makeElement("p", "admin-listing-summary", `${weightSummary}${placeSummary ? " · " + placeSummary : ""}`));
    } else {
      card.append(title);
      card.appendChild(makeElement("p", "", `وضعیت: ${statusLabel} · ${weightSummary}${placeSummary ? " · " + placeSummary : ""}`));
      if (item.status === "rejected" && (item.rejection_reason_label || item.rejection_reason_text)) {
        const rejectionBox = makeElement("div", "account-summary listing-rejection-notice");
        rejectionBox.appendChild(makeElement("strong", "", "دلیل رد آگهی"));
        if (item.rejection_reason_label) rejectionBox.appendChild(makeElement("p", "", item.rejection_reason_label));
        if (item.rejection_reason_text) rejectionBox.appendChild(makeElement("p", "", "توضیح مدیر: " + item.rejection_reason_text));
        card.appendChild(rejectionBox);
      }
    }

    const photoUrls = [item.image_url || item.photo_url, item.image_url_2 || item.photo_url_2]
      .map(value => String(value || "").trim())
      .filter(value => /^https:\/\//i.test(value));

    if (staff) {
      const extraDetails = makeElement("div", "admin-listing-extra");
      extraDetails.hidden = true;
      const detailHeader = makeElement("div", "admin-listing-detail-header");
      const detailHeading = makeElement("div", "");
      detailHeading.append(makeElement("strong", "", "پرونده کامل آگهی"));
      detailHeading.append(makeElement("small", "", "شناسه آگهی #" + item.id));
      let listingDetailsOriginParent = null;
      let listingDetailsOriginNext = null;
      const closeListingDetails = makeElement("button", "account-action", "بستن پرونده");
      closeListingDetails.type = "button";
      closeListingDetails.addEventListener("click", () => {
        extraDetails.classList.remove("modal-open");
        extraDetails.hidden = true;
        document.body.classList.remove("admin-modal-lock");
        if (listingDetailsOriginParent) listingDetailsOriginParent.insertBefore(extraDetails, listingDetailsOriginNext && listingDetailsOriginNext.parentNode === listingDetailsOriginParent ? listingDetailsOriginNext : null);
        detailsToggle.textContent = "نمایش جزئیات و تصاویر";
        detailsToggle.setAttribute("aria-expanded", "false");
      });
      detailHeader.append(detailHeading, closeListingDetails);
      extraDetails.appendChild(detailHeader);
      if (photoUrls.length) {
        const photos = makeElement("div", "account-listing-photos");
        photoUrls.forEach((url, index) => {
          const photo = document.createElement("img");
          photo.className = "account-listing-photo";
          photo.alt = `تصویر ${index + 1} آگهی`;
          photo.loading = "lazy";
          photo.src = url;
          photo.onerror = () => photo.remove();
          photos.appendChild(photo);
        });
        extraDetails.appendChild(photos);
      }

      const details = makeElement("div", "admin-listing-preview-details");
      if (item.status === "rejected" && (item.rejection_reason_label || item.rejection_reason_text)) {
        const rejectionBox = makeElement("div", "account-summary listing-rejection-notice");
        rejectionBox.appendChild(makeElement("strong", "", "دلیل ثبت‌شده برای رد آگهی"));
        if (item.rejection_reason_label) rejectionBox.appendChild(makeElement("p", "", item.rejection_reason_label));
        if (item.rejection_reason_text) rejectionBox.appendChild(makeElement("p", "", "توضیح مدیر: " + item.rejection_reason_text));
        details.appendChild(rejectionBox);
      }
      const weightText = item.weight == null || item.weight === ""
        ? "اعلام نشده"
        : `${item.weight} ${item.weight_unit === "soot" || item.weight_unit === "سوت" ? "سوت" : "گرم"}`;
      const purityText = item.purity || item.karat || "اعلام نشده";
      const locationText = [item.province, item.city].filter(Boolean).join("، ") || "اعلام نشده";
      let priceText = "اعلام نشده";
      if (item.pricing_method === "fixed" && item.price != null && item.price !== "") {
        const numericPrice = Number(item.price);
        priceText = Number.isFinite(numericPrice) ? `${numericPrice.toLocaleString("fa-IR")} تومان` : String(item.price);
      } else if (item.pricing_method === "percent" && item.pricing_value != null) {
        priceText = `${item.pricing_value}٪ بالاتر از تابلو`;
      } else if (item.pricing_method === "amount" && item.pricing_value != null) {
        priceText = `${Number(item.pricing_value).toLocaleString("fa-IR")} تومان بالاتر از تابلو`;
      } else if (item.pricing_method === "negotiable") {
        priceText = "توافقی";
      }
      const addDetail = (label, value) => details.appendChild(makeElement("p", "", `${label}: ${value || "اعلام نشده"}`));
      addDetail("نوع کالا", item.product_type || item.item_type || item.title);
      addDetail("وزن", weightText);
      addDetail("عیار", purityText);
      addDetail("استان و شهر", locationText);
      addDetail("قیمت‌گذاری", priceText);
      addDetail("توضیحات فروشنده", item.description || "توضیحی ثبت نشده است");
      if (item.created_at) addDetail("تاریخ ثبت", new Date(item.created_at).toLocaleString("fa-IR"));
      extraDetails.appendChild(details);

      const sellerButton = makeElement("button", "account-action", "اطلاعات فروشنده");
      sellerButton.type = "button";
      sellerButton.setAttribute("aria-expanded", "false");
      const sellerDetails = makeElement("div", "account-seller-details");
      sellerDetails.hidden = true;
      const account = item.seller_account || null;
      const sellerName = account?.full_name || item.seller_name || "ثبت نشده";
      const sellerMobile = account?.mobile || item.seller_mobile || "ثبت نشده";
      sellerDetails.appendChild(makeElement("p", "", `نام فروشنده: ${sellerName}`));
      sellerDetails.appendChild(makeElement("p", "", `شماره تماس: ${sellerMobile}`));
      sellerDetails.appendChild(makeElement("p", "", `استان و شهر سکونت: ${[account?.province, account?.city].filter(Boolean).join("، ") || "ثبت نشده"}`));
      sellerDetails.appendChild(makeElement("p", "", `آدرس: ${account?.address || "ثبت نشده"}`));
      sellerDetails.appendChild(makeElement("p", "", `کد ملی: ${account?.national_id || "ثبت نشده"}`));
      sellerDetails.appendChild(makeElement("p", "", `وضعیت حساب: ${account ? (account.is_active ? "فعال" : "غیرفعال") : (item.owner_user_id ? "اطلاعات حساب در دسترس نیست" : "آگهی بدون مالک حساب کاربری")}`));
      sellerButton.addEventListener("click", () => {
        const opening = sellerDetails.hidden;
        sellerDetails.hidden = !opening;
        sellerButton.setAttribute("aria-expanded", opening ? "true" : "false");
        sellerButton.textContent = opening ? "بستن اطلاعات فروشنده" : "اطلاعات فروشنده";
      });
      extraDetails.append(sellerButton, sellerDetails);

      const detailsToggle = makeElement("button", "account-action admin-listing-toggle", "نمایش جزئیات و تصاویر");
      detailsToggle.type = "button";
      detailsToggle.setAttribute("aria-expanded", "false");
      detailsToggle.addEventListener("click", () => {
        if (extraDetails.parentNode !== document.body) {
          listingDetailsOriginParent = extraDetails.parentNode;
          listingDetailsOriginNext = extraDetails.nextSibling;
          document.body.appendChild(extraDetails);
        }
        extraDetails.hidden = false;
        extraDetails.classList.add("modal-open");
        document.body.classList.add("admin-modal-lock");
        detailsToggle.setAttribute("aria-expanded", "true");
        detailsToggle.textContent = "پرونده آگهی باز است";
      });
      card.append(detailsToggle, extraDetails);
    } else {
      if (photoUrls.length) {
        const photos = makeElement("div", "account-listing-photos");
        photoUrls.forEach((url, index) => {
          const photo = document.createElement("img");
          photo.className = "account-listing-photo";
          photo.alt = `تصویر ${index + 1} آگهی`;
          photo.loading = "lazy";
          photo.src = url;
          photo.onerror = () => photo.remove();
          photos.appendChild(photo);
        });
        card.appendChild(photos);
      }
    }

    const actions = makeElement("div", "account-actions");
    if (staff) {
      if (admin && item.invoice_available) actions.appendChild(invoiceActionButton(item.id));
      if (item.deleted_at) {
        actions.appendChild(accountActionButton("بازیابی", "restore", item.id));
      } else {
        if (item.status === "pending") {
          actions.appendChild(accountActionButton("انتشار", "publish", item.id));
          actions.appendChild(accountActionButton("رد آگهی", "reject", item.id, "listing", true));
        }
        if (item.status === "published") actions.appendChild(accountActionButton("فروخته شد", "sold", item.id));
        if (item.status !== "deleted") actions.appendChild(accountActionButton("حذف", "delete", item.id, "listing", true));
      }
    } else if (!item.deleted_at) {
      if (["pending", "published"].includes(item.status)) {
        const edit = makeElement("button", "account-action", "ویرایش آگهی");
        edit.type = "button";
        edit.addEventListener("click", () => openListingEditor(item));
        actions.appendChild(edit);
      }
      if (item.status === "published") actions.appendChild(accountActionButton("فروخته شد", "sold", item.id));
      actions.appendChild(accountActionButton("حذف آگهی", "delete", item.id, "listing", true));
    }
    if (actions.childElementCount) card.appendChild(actions);
    box.appendChild(card);
  });
}

let adminMembersPage = 1;
let adminMembersSearch = "";
let adminMembersStatus = "all";
let adminMembersRole = "all";
let adminMembersListings = "all";
let adminMembersSort = "newest";
let adminMemberListingsPages = {};

function invoiceActionButton(listingId) {
  const button = makeElement("button", "account-action", "مشاهده فاکتور");
  button.type = "button";
  button.addEventListener("click", () => openAdminInvoice(listingId));
  return button;
}

async function openAdminInvoice(listingId) {
  if (!currentAuthSession?.access_token || currentUserRole !== "admin") return;
  const invoiceWindow = window.open("about:blank", "_blank");
  try {
    const params = new URLSearchParams({ action: "admin_invoice", listing_id: String(listingId) });
    const response = await fetch(LISTINGS_API + "?" + params.toString(), {
      cache: "no-store",
      headers: { "Accept": "application/json", "Authorization": `Bearer ${currentAuthSession.access_token}` }
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.ok || !result.url) throw new Error(result.error || "دریافت لینک امن فاکتور ناموفق بود.");
    if (invoiceWindow) invoiceWindow.location.href = result.url;
    else window.location.href = result.url;
  } catch (error) {
    if (invoiceWindow) invoiceWindow.close();
    showToast(error.message || "فاکتور باز نشد.");
  }
}

async function loadAdminDashboardStats() {
  if (!currentAuthSession?.access_token || !isSuperAdmin()) return;
  const box = document.getElementById("adminWorkspaceOverview");
  if (!box) return;
  box.replaceChildren(makeElement("p", "account-empty", "در حال دریافت آمار سامانه و بازدیدها…"));
  try {
    const params = new URLSearchParams({ action: "admin_dashboard_stats" });
    const response = await fetch(LISTINGS_API + "?" + params.toString(), {
      cache: "no-store",
      headers: { "Accept": "application/json", "Authorization": `Bearer ${currentAuthSession.access_token}` }
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.ok || !result.stats) throw new Error(result.error || "دریافت آمار مدیریتی ناموفق بود.");
    renderAdminDashboard(box, result.stats);
    adminDashboardLoaded = true;
  } catch (error) {
    box.replaceChildren(
      makeElement("h3", "admin-members-title", "داشبورد مدیریتی"),
      makeElement("p", "account-empty", error.message || "گزارش مدیریتی دریافت نشد."),
      makeElement("p", "admin-overview-note", "اگر این نخستین راه‌اندازی آمار بازدید است، ابتدا فایل migration نسخه آزمایشی را در Supabase Staging اجرا کنید.")
    );
  }
}

function renderAdminDashboard(box, stats) {
  box.replaceChildren();
  const wrap = makeElement("div", "admin-overview");
  const heading = makeElement("div", "admin-overview-heading");
  const titleWrap = document.createElement("div");
  titleWrap.append(
    makeElement("h3", "", "داشبورد مدیریتی زرین ماه"),
    makeElement("p", "", "نمای کلی اعضا، آگهی‌ها و میزان مراجعه به سایت")
  );
  const refresh = makeElement("button", "account-action", "به‌روزرسانی آمار");
  refresh.type = "button";
  refresh.addEventListener("click", loadAdminDashboardStats);
  heading.append(titleWrap, refresh);
  wrap.appendChild(heading);

  const fmt = value => Math.max(0, Number(value) || 0).toLocaleString("fa-IR");
  const makeCards = (title, items) => {
    wrap.appendChild(makeElement("h4", "admin-overview-subtitle", title));
    const grid = makeElement("div", "admin-overview-grid");
    items.forEach(item => {
      const card = makeElement("div", "admin-overview-card");
      card.append(
        makeElement("small", "", item.label),
        makeElement("strong", "", fmt(item.value)),
        makeElement("span", "", item.note || "")
      );
      grid.appendChild(card);
    });
    wrap.appendChild(grid);
  };
  makeCards("وضعیت اعضا و آگهی‌ها", [
    {label:"کل اعضا",value:stats.members_total,note:"تمام حساب‌های ثبت‌شده"},
    {label:"اعضای فعال",value:stats.members_active,note:"حساب‌های فعال"},
    {label:"اعضای غیرفعال",value:stats.members_inactive,note:"حساب‌های غیرفعال"},
    {label:"اعضای دارای آگهی",value:stats.members_with_listings,note:"حداقل یک آگهی ثبت‌شده"},
    {label:"کل آگهی‌های فعال",value:stats.listings_total,note:"بدون آگهی‌های حذف‌شده"},
    {label:"در انتظار بررسی",value:stats.listings_pending,note:"نیازمند بررسی مدیر"},
    {label:"منتشرشده",value:stats.listings_published,note:"در ویترین سایت"},
    {label:"فروخته‌شده",value:stats.listings_sold,note:"آگهی‌های فروخته‌شده"}
  ]);
  makeCards("بازدید و مراجعه به سایت", [
    {label:"بازدید امروز",value:stats.visits_today,note:"نشست‌های ثبت‌شده امروز"},
    {label:"۷ روز اخیر",value:stats.visits_7d,note:"تعداد مراجعه‌ها"},
    {label:"۳۰ روز اخیر",value:stats.visits_30d,note:"تعداد مراجعه‌ها"},
    {label:"مجموع بازدیدها",value:stats.visits_total,note:"از زمان فعال‌سازی آمار"},
    {label:"بازدیدکننده یکتا · ۳۰ روز",value:stats.visitors_30d,note:"مرورگرهای متمایز تقریبی"},
    {label:"بازدیدکننده یکتا · کل",value:stats.visitors_total,note:"شناسه‌های ناشناس ثبت‌شده"}
  ]);

  const chartSection = makeElement("section", "admin-overview-section");
  chartSection.appendChild(makeElement("h4", "admin-overview-subtitle", "روند بازدید روزانه · ۳۰ روز اخیر"));
  const daily = Array.isArray(stats.visits_daily) ? stats.visits_daily : [];
  const max = Math.max(1, ...daily.map(item => Number(item.visits) || 0));
  const chart = makeElement("div", "admin-overview-chart");
  daily.forEach((item, index) => {
    const col = makeElement("div", "admin-overview-chart-col");
    const value = Math.max(0, Number(item.visits) || 0);
    const bar = makeElement("div", "admin-overview-chart-bar");
    bar.style.height = `${Math.max(value ? 5 : 2, value / max * 100)}px`;
    bar.title = `${item.day || ""} · ${fmt(value)} بازدید · ${fmt(item.unique_visitors)} بازدیدکننده یکتا`;
    col.appendChild(bar);
    const label = document.createElement("small");
    if (index % 5 === 0 || index === daily.length - 1) {
      const date = new Date(String(item.day || "") + "T00:00:00");
      label.textContent = Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat("fa-IR",{day:"numeric",month:"numeric"}).format(date);
    }
    col.appendChild(label);
    chart.appendChild(col);
  });
  chartSection.appendChild(chart);
  chartSection.appendChild(makeElement("p", "admin-overview-note", "هر بازدید معادل یک نشست مرورگر است؛ بازخوانی‌های مکرر در همان نشست دوباره شمرده نمی‌شوند. شناسه‌ها ناشناس‌اند و IP یا اطلاعات تماس ذخیره نمی‌شود."));
  wrap.appendChild(chartSection);
  wrap.appendChild(makeElement("p", "admin-overview-note", "آمار از زمان فعال‌شدن سیستم ثبت بازدید جمع‌آوری می‌شود و شامل بازدیدهای گذشته نیست."));
  box.appendChild(wrap);
}

async function loadAdminMembers() {
  if (!currentAuthSession?.access_token || !canManageMembers()) return;
  const box = document.getElementById("adminWorkspaceMembers") || document.getElementById("accountAdmin");
  const params = new URLSearchParams({
    action: "admin_members",
    members_page: String(adminMembersPage),
    members_search: adminMembersSearch,
    members_status: adminMembersStatus,
    members_role: adminMembersRole,
    members_listings: adminMembersListings,
    members_sort: adminMembersSort
  });
  try {
    const response = await fetch(LISTINGS_API + "?" + params.toString(), {
      cache: "no-store",
      headers: { "Accept": "application/json", "Authorization": `Bearer ${currentAuthSession.access_token}` }
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.ok) throw new Error(result.error || "دریافت فهرست اعضا ناموفق بود.");
    renderAdminMembers(box, result);
  } catch (error) {
    const section = box.querySelector(".admin-members-section") || box;
    section.appendChild(makeElement("p", "account-empty", error.message || "فهرست اعضا دریافت نشد."));
  }
}

async function loadAdminStorageUsage(box) {
  if (!box || !currentAuthSession?.access_token || !isSuperAdmin()) return;
  let section = box.querySelector(".admin-storage-section");
  if (!section) {
    section = makeElement("div", "admin-members-section admin-storage-section");
    box.appendChild(section);
  }
  section.replaceChildren();
  section.appendChild(makeElement("h4", "admin-members-title", "وضعیت فضای ذخیره‌سازی"));
  section.appendChild(makeElement("p", "account-empty", "در حال بررسی حجم عکس‌ها و فاکتورها…"));
  try {
    const params = new URLSearchParams({ action: "admin_storage_usage" });
    const response = await fetch(LISTINGS_API + "?" + params.toString(), {
      cache: "no-store",
      headers: { "Accept": "application/json", "Authorization": `Bearer ${currentAuthSession.access_token}` }
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.ok || !Array.isArray(result.storage)) {
      throw new Error(result.error || "گزارش فضای ذخیره‌سازی دریافت نشد.");
    }
    section.replaceChildren();
    section.appendChild(makeElement("h4", "admin-members-title", "وضعیت فضای ذخیره‌سازی"));
    const formatBytes = value => {
      const bytes = Math.max(0, Number(value) || 0);
      if (bytes < 1024) return `${bytes.toLocaleString("fa-IR")} بایت`;
      if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} کیلوبایت`;
      if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} مگابایت`;
      return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} گیگابایت`;
    };
    result.storage.forEach(item => {
      const row = makeElement("div", "admin-member-card");
      const title = item.bucket === "listing-images" ? "عکس آگهی‌ها" : "فاکتورهای فروش";
      row.appendChild(makeElement("strong", "", title));
      row.appendChild(makeElement("p", "", `${formatBytes(item.bytes)} · ${Number(item.files || 0).toLocaleString("fa-IR")} فایل`));
      if (Number(item.unknown_size_files || 0) > 0) {
        row.appendChild(makeElement("p", "account-empty", "اندازه " + Number(item.unknown_size_files).toLocaleString("fa-IR") + " فایل از Storage قابل خواندن نبود؛ حجم نمایش‌داده‌شده فقط مجموع فایل‌های اندازه‌گیری‌شده است."));
      }
      if (Array.isArray(item.diagnostics) && item.diagnostics.length) {
        const diagnosticText = JSON.stringify(item.diagnostics, null, 2);
        const diagnostic = makeElement("pre", "account-empty", "گزارش تشخیصی (بدون نام فایل):\n" + diagnosticText);
        diagnostic.style.whiteSpace = "pre-wrap";
        diagnostic.style.overflowWrap = "anywhere";
        row.appendChild(diagnostic);
      }
      const percent = Math.max(0, Math.min(100, Number(item.used_percent) || 0));
      const bar = document.createElement("div");
      bar.style.cssText = "height:9px;background:#263039;border-radius:99px;overflow:hidden;margin:8px 0";
      const fill = document.createElement("div");
      fill.style.cssText = `height:100%;width:${percent}%;background:${percent >= 85 ? "#d65d5d" : percent >= 75 ? "#d4a64a" : "#4baf7a"};border-radius:99px`;
      bar.appendChild(fill);
      row.appendChild(bar);
      row.appendChild(makeElement("p", "", `${percent.toLocaleString("fa-IR")}% از سهمیه ۱ گیگابایتی طرح رایگان`));
      if (item.truncated) row.appendChild(makeElement("p", "account-empty", "گزارش به سقف تعداد فایل قابل شمارش رسیده است."));
      section.appendChild(row);
    });
    section.appendChild(makeElement("p", "account-empty", "فاکتورها خودکار حذف نمی‌شوند. پاک‌سازی عکس‌های آگهی حذف‌شده فقط پس از تعیین تکلیف نهایی و با امکان بازیابی انجام خواهد شد."));
  } catch (error) {
    section.replaceChildren(
      makeElement("h4", "admin-members-title", "وضعیت فضای ذخیره‌سازی"),
      makeElement("p", "account-empty", error.message || "گزارش فضای ذخیره‌سازی دریافت نشد.")
    );
  }
}

function renderAdminMembers(box, data) {
  let section = box.querySelector(".admin-members-section");
  if (!section) {
    section = makeElement("div", "admin-members-section");
    box.appendChild(section);
  }
  section.replaceChildren();
  const totalMembers = Number(data.pagination?.total || 0);
  section.appendChild(makeElement("h4", "admin-members-title", `مدیریت اعضا · ${totalMembers.toLocaleString("fa-IR")} عضو`));
  const toolbar = makeElement("div", "admin-member-toolbar");
  const search = document.createElement("input");
  search.type = "search";
  search.maxLength = 80;
  search.placeholder = "جست‌وجوی نام یا شماره موبایل";
  search.value = adminMembersSearch;
  const apply = makeElement("button", "account-action", "جست‌وجو");
  apply.type = "button";
  const runSearch = () => {
    adminMembersSearch = search.value.trim();
    adminMembersPage = 1;
    loadAdminMembers();
  };
  apply.addEventListener("click", runSearch);
  search.addEventListener("keydown", event => { if (event.key === "Enter") runSearch(); });
  const makeFilter = (items, current, setter) => {
    const select = document.createElement("select");
    select.className = "admin-member-filter";
    items.forEach(item => { const option=document.createElement("option"); option.value=item[0]; option.textContent=item[1]; select.appendChild(option); });
    select.value = current;
    select.addEventListener("change", () => { setter(select.value); adminMembersPage=1; loadAdminMembers(); });
    return select;
  };
  const statusFilter=makeFilter([["all","همه وضعیت‌ها"],["active","فقط فعال"],["inactive","فقط غیرفعال"]],adminMembersStatus,v=>adminMembersStatus=v);
  const roleFilter=makeFilter([["all","همه نقش‌ها"],["user","کاربر عادی"],["listing_manager","مدیر آگهی‌ها"],["member_manager","مدیر اعضا"],["admin","مدیر کل"]],adminMembersRole,v=>adminMembersRole=v);
  const listingFilter=makeFilter([["all","همه اعضا"],["with","دارای آگهی"],["without","بدون آگهی"]],adminMembersListings,v=>adminMembersListings=v);
  const sortFilter=makeFilter([["newest","جدیدترین عضویت"],["oldest","قدیمی‌ترین عضویت"],["most_listings","بیشترین آگهی"]],adminMembersSort,v=>adminMembersSort=v);
  toolbar.append(search,apply,statusFilter,roleFilter,listingFilter,sortFilter);
  section.appendChild(toolbar);

  const list = makeElement("div", "admin-member-list");
  if (!data.members?.length) list.appendChild(makeElement("p", "account-empty", "عضوی با این مشخصات پیدا نشد."));
  (data.members || []).forEach(member => {
    const card = makeElement("article", "admin-member-card");
    const counts = member.listing_counts || {};
    const roleLabel = ROLE_LABELS[member.role] || ROLE_LABELS.user;
    const statusLabel = member.is_active ? "فعال" : "غیرفعال";
    const heading = makeElement("div", "admin-member-heading");
    const identity = makeElement("div", "admin-member-identity");
    identity.append(makeElement("strong", "", member.full_name || "بدون نام"));
    identity.append(makeElement("span", "", member.mobile || "شماره تماس ثبت نشده"));
    heading.append(identity);
    heading.append(makeElement("span", member.is_active ? "admin-member-state active" : "admin-member-state inactive", statusLabel));
    card.append(heading);
    const role = makeElement("p", "admin-member-card-role", roleLabel);
    card.append(role);
    const stats = makeElement("div", "admin-member-stats");
    [["کل",counts.total],["منتشرشده",counts.published],["در انتظار",counts.pending],["فروخته‌شده",counts.sold]].forEach(([label,value]) => {
      const stat = makeElement("div", "admin-member-stat");
      stat.append(makeElement("b", "", Number(value || 0).toLocaleString("fa-IR")), makeElement("small", "", label));
      stats.appendChild(stat);
    });
    card.append(stats);

    const profile = makeElement("div", "admin-member-profile");
    profile.hidden = true;
    const modalHead = makeElement("div", "admin-member-modal-head");
    const modalTitle = makeElement("div", "admin-member-identity");
    modalTitle.append(makeElement("strong", "", "پرونده عضو · " + (member.full_name || "بدون نام")));
    modalTitle.append(makeElement("span", "", "شناسه عضویت: " + String(member.id || "—")));
    let profileOriginParent = null;
    let profileOriginNext = null;
    const closeProfile = makeElement("button", "account-action", "بستن پرونده");
    closeProfile.type = "button";
    closeProfile.addEventListener("click", () => {
      profile.classList.remove("modal-open");
      profile.hidden = true;
      document.body.classList.remove("admin-modal-lock");
      if (profileOriginParent) profileOriginParent.insertBefore(profile, profileOriginNext && profileOriginNext.parentNode === profileOriginParent ? profileOriginNext : null);
      detailsButton.textContent = "جزئیات عضو";
    });
    modalHead.append(modalTitle, closeProfile);
    profile.appendChild(modalHead);

    const overview = makeElement("div", "admin-member-profile-overview");
    [["کل آگهی‌ها",counts.total],["در انتظار بررسی",counts.pending],["منتشرشده",counts.published],["فروخته‌شده",counts.sold],["ردشده",counts.rejected],["حذف‌شده",counts.deleted]].forEach(([label,value]) => {
      const stat = makeElement("div", "admin-member-profile-stat");
      stat.append(makeElement("b", "", Number(value || 0).toLocaleString("fa-IR")), makeElement("small", "", label));
      overview.appendChild(stat);
    });
    profile.appendChild(overview);

    const infoSection = makeElement("section", "admin-member-profile-section");
    infoSection.appendChild(makeElement("h5", "", "اطلاعات شخصی و حساب"));
    const rows = [
      ["نام و نام خانوادگی",member.full_name],
      ["شماره تماس",member.mobile],
      ["استان",member.province],
      ["شهر",member.city],
      ["نشانی کامل",member.address],
      ...(isSuperAdmin() ? [["کد ملی",member.national_id]] : []),
      ["شناسه حساب",member.id],
      ["تاریخ عضویت",member.created_at ? new Date(member.created_at).toLocaleString("fa-IR") : null],
      ["آخرین به‌روزرسانی",member.updated_at ? new Date(member.updated_at).toLocaleString("fa-IR") : null],
      ["نقش حساب",roleLabel],
      ["شرح سطح دسترسی",roleDescriptionText(member.role)],
      ["وضعیت حساب",statusLabel]
    ];
    const grid = makeElement("div", "admin-member-profile-grid");
    rows.forEach(([label,value]) => {
      const item = makeElement("div", "admin-member-profile-field");
      item.append(makeElement("small", "", label), makeElement("span", "", value == null || value === "" ? "ثبت نشده" : String(value)));
      grid.appendChild(item);
    });
    infoSection.appendChild(grid);
    profile.appendChild(infoSection);

    const management = makeElement("section", "admin-member-profile-section");
    management.appendChild(makeElement("h5", "", "مدیریت حساب و دسترسی‌ها"));
    const actions = makeElement("div", "admin-member-profile-actions");
    if (isSuperAdmin() && member.role !== "admin" && member.id !== currentAuthSession?.user?.id) {
      const roleWrap = makeElement("label", "admin-member-role-control");
      roleWrap.appendChild(makeElement("small", "", "تغییر نقش عضو"));
      const roleSelect = document.createElement("select");
      [["user","کاربر عادی"],["listing_manager","مدیر آگهی‌ها"],["member_manager","مدیر اعضا"]].forEach(([value,label]) => {
        const option = document.createElement("option"); option.value = value; option.textContent = label; roleSelect.appendChild(option);
      });
      roleSelect.value = ["user","listing_manager","member_manager"].includes(member.role) ? member.role : "user";
      const roleSummary = makeElement("p", "admin-member-role-summary", ROLE_DESCRIPTIONS[roleSelect.value]?.summary || ROLE_DESCRIPTIONS.user.summary);
      roleSelect.addEventListener("change", () => {
        const nextRole = roleSelect.value;
        roleSummary.textContent = ROLE_DESCRIPTIONS[nextRole]?.summary || ROLE_DESCRIPTIONS.user.summary;
        updateAdminMemberRole(member, nextRole);
      });
      roleWrap.append(roleSelect, roleSummary);
      actions.appendChild(roleWrap);
    }
    const edit = makeElement("button", "account-action", "ویرایش نام عضو");
    edit.type = "button";
    edit.addEventListener("click", () => editAdminMember(member));
    actions.appendChild(edit);
    const active = makeElement("button", member.is_active ? "account-action danger" : "account-action", member.is_active ? "غیرفعال‌کردن حساب" : "فعال‌کردن حساب");
    active.type = "button";
    active.addEventListener("click", () => updateAdminMember(member, { full_name: member.full_name, is_active: !member.is_active }));
    actions.appendChild(active);
    const listingsButton = makeElement("button", "account-action", "مشاهده آگهی‌های عضو");
    listingsButton.type = "button";
    listingsButton.addEventListener("click", () => toggleAdminMemberListings(member, profile, listingsButton));
    actions.appendChild(listingsButton);
    management.appendChild(actions);
    profile.appendChild(management);

    const listingsSection = makeElement("section", "admin-member-profile-section admin-member-listings-section");
    listingsSection.appendChild(makeElement("h5", "", "آگهی‌های ثبت‌شده عضو"));
    profile.appendChild(listingsSection);

    if (isSuperAdmin()) {
      const audit = makeElement("section", "admin-member-audit admin-member-profile-section");
      audit.appendChild(makeElement("h5", "", "سوابق مدیریتی"));
      audit.dataset.loaded = "false";
      profile.appendChild(audit);
    }

    const detailsButton = makeElement("button", "account-action admin-member-open", "جزئیات عضو");
    detailsButton.type = "button";
    detailsButton.addEventListener("click", () => {
      if (profile.parentNode !== document.body) {
        profileOriginParent = profile.parentNode;
        profileOriginNext = profile.nextSibling;
        document.body.appendChild(profile);
      }
      profile.hidden = false;
      profile.classList.add("modal-open");
      document.body.classList.add("admin-modal-lock");
      detailsButton.textContent = "پرونده عضو باز است";
      if (isSuperAdmin()) {
        const audit = profile.querySelector(".admin-member-audit");
        if (audit && audit.dataset.loaded !== "true") {
          audit.dataset.loaded = "true";
          audit.appendChild(makeElement("p", "account-empty", "در حال دریافت سوابق…"));
          loadAdminMemberAudit(member.id, audit);
        }
      }
    });
    card.appendChild(detailsButton);
    card.appendChild(profile);
    list.appendChild(card);
  });
  section.appendChild(list);
  const pagination = data.pagination || {};
  const totalPages = Math.max(1, Number(pagination.total_pages) || 1);
  const page = Math.min(totalPages, Math.max(1, Number(pagination.page) || 1));
  const nav = makeElement("div", "account-pagination");
  const prev = makeElement("button", "", "قبلی");
  prev.type = "button"; prev.disabled = page <= 1;
  prev.addEventListener("click", () => { adminMembersPage = page - 1; loadAdminMembers(); });
  const next = makeElement("button", "", "بعدی");
  next.type = "button"; next.disabled = page >= totalPages;
  next.addEventListener("click", () => { adminMembersPage = page + 1; loadAdminMembers(); });
  nav.append(prev, makeElement("span", "", `صفحه ${page.toLocaleString("fa-IR")} از ${totalPages.toLocaleString("fa-IR")} · ${totalMembers.toLocaleString("fa-IR")} عضو`), next);
  section.appendChild(nav);
}

async function loadAdminMemberAudit(memberId, box) {
  if (!currentAuthSession?.access_token || !isSuperAdmin()) return;
  try {
    const params = new URLSearchParams({action:'admin_member_audit',member_id:String(memberId)});
    const response = await fetch(LISTINGS_API + '?' + params.toString(), {cache:'no-store',headers:{Authorization:'Bearer ' + currentAuthSession.access_token}});
    const result = await response.json().catch(()=>({}));
    if (!response.ok || !result.ok) throw new Error(result.error || 'دریافت سوابق ناموفق بود.');
    box.replaceChildren(makeElement('h5','','سوابق مدیریتی'));
    if (!result.audit || !result.audit.length) { box.appendChild(makeElement('p','account-empty','هنوز سابقه‌ای ثبت نشده است.')); return; }
    result.audit.forEach(entry => {
      const row=makeElement('div','admin-member-audit-row');
      const action=entry.action==='member_role_update'?'تغییر نقش':'ویرایش اطلاعات عضو';
      const when=entry.created_at?new Date(entry.created_at).toLocaleString('fa-IR'):'';
      const oldV=entry.old_values||{}, newV=entry.new_values||{};
      let detail='';
      if (oldV.role || newV.role) detail='نقش: '+(ROLE_LABELS[oldV.role]||oldV.role||'—')+' ← '+(ROLE_LABELS[newV.role]||newV.role||'—');
      else if (newV.full_name) detail='نام: '+newV.full_name;
      else if (typeof newV.is_active==='boolean') detail='وضعیت حساب: '+(newV.is_active?'فعال':'غیرفعال');
      row.append(makeElement('strong','',action),makeElement('small','',when),makeElement('span','',detail||'جزئیات ثبت نشده'));
      box.appendChild(row);
    });
  } catch(error) { box.replaceChildren(makeElement('h5','','سوابق مدیریتی'),makeElement('p','account-empty',error.message||'سوابق دریافت نشد.')); }
}
async function toggleAdminMemberListings(member, profile, button) {
  const existing = profile.querySelector(".admin-member-listings");
  if (existing) {
    existing.remove();
    button.textContent = "مشاهده آگهی‌های عضو";
    return;
  }
  button.textContent = "بستن فهرست آگهی‌ها";
  const panel = makeElement("div", "admin-member-listings");
  panel.appendChild(makeElement("p", "account-empty", "در حال دریافت آگهی‌های عضو..."));
  const section = profile.querySelector(".admin-member-listings-section");
  (section || profile).appendChild(panel);
  await loadAdminMemberListings(member.id, panel);
}

async function loadAdminMemberListings(memberId, panel) {
  if (!currentAuthSession?.access_token || !canOpenAdminWorkspace()) return;
  const page = adminMemberListingsPages[memberId] || 1;
  const params = new URLSearchParams({
    action: "admin_member_listings",
    member_id: String(memberId),
    member_listings_page: String(page)
  });
  try {
    const response = await fetch(LISTINGS_API + "?" + params.toString(), {
      cache: "no-store",
      headers: { "Accept": "application/json", "Authorization": `Bearer ${currentAuthSession.access_token}` }
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.ok) throw new Error(result.error || "دریافت آگهی‌های عضو ناموفق بود.");
    renderAdminMemberListings(memberId, panel, result);
  } catch (error) {
    panel.replaceChildren(makeElement("p", "account-empty", error.message || "آگهی‌های عضو دریافت نشد."));
  }
}

function renderAdminMemberListings(memberId, panel, data) {
  panel.replaceChildren();
  const items = data.listings || [];
  const pagination = data.pagination || {};
  panel.appendChild(makeElement("strong", "", `آگهی‌های این عضو · ${Number(pagination.total || 0).toLocaleString("fa-IR")}`));
  if (!items.length) panel.appendChild(makeElement("p", "account-empty", "برای این عضو آگهی‌ای ثبت نشده است."));
  const statusLabels = { pending: "در انتظار تأیید", published: "منتشرشده", sold: "فروخته‌شده", deleted: "حذف‌شده" };
  items.forEach(item => {
    const card = makeElement("article", "admin-member-listing");
    const status = item.deleted_at ? "deleted" : item.status;
    const summary = makeElement("button", "admin-member-listing-summary", "");
    summary.type = "button";
    const imageUrl = String(item.image_url || item.photo_url || "").trim();
    if (imageUrl && /^https:\/\//i.test(imageUrl)) {
      const photo = document.createElement("img");
      photo.className = "admin-member-listing-thumb";
      photo.alt = "تصویر آگهی";
      photo.loading = "lazy";
      photo.src = imageUrl;
      photo.onerror = () => photo.remove();
      summary.appendChild(photo);
    }
    const summaryText = makeElement("span", "admin-member-listing-summary-text");
    summaryText.appendChild(makeElement("strong", "", item.title || item.product_type || "آگهی بدون عنوان"));
    summaryText.appendChild(makeElement("small", "", `${item.product_type || "نوع نامشخص"} · ${item.weight == null ? "وزن نامشخص" : item.weight + " " + (item.weight_unit === "سوت" ? "سوت" : "گرم")} · ${[item.city,item.province].filter(Boolean).join("، ") || "موقعیت نامشخص"}`));
    summary.appendChild(summaryText);
    summary.appendChild(makeElement("span", "admin-listing-status " + status, statusLabels[status] || status || "نامشخص"));
    const detail = makeElement("div", "admin-member-listing-detail");
    detail.hidden = true;
    summary.addEventListener("click", () => {
      detail.hidden = !detail.hidden;
      summary.setAttribute("aria-expanded", detail.hidden ? "false" : "true");
    });
    const fields = [
      ["شناسه آگهی",item.id],
      ["عنوان",item.title],
      ["نوع محصول",item.product_type],
      ["وزن",item.weight == null ? null : item.weight + " " + (item.weight_unit === "سوت" ? "سوت" : "گرم")],
      ["عیار",item.purity],
      ["استان",item.province],
      ["شهر",item.city],
      ["روش قیمت‌گذاری",item.pricing_method],
      ["قیمت",item.price],
      ["توضیحات",item.description],
      ["تاریخ ثبت",item.created_at ? new Date(item.created_at).toLocaleString("fa-IR") : null],
      ["آخرین ویرایش",item.updated_at ? new Date(item.updated_at).toLocaleString("fa-IR") : null],
      ["وضعیت",statusLabels[status] || status],
      ["فاکتور",item.invoice_available ? "فاکتور ثبت شده" : "فاکتور ثبت نشده"]
    ];
    const grid = makeElement("div", "admin-member-listing-grid");
    fields.forEach(([label,value]) => {
      const field = makeElement("div", "admin-member-listing-field");
      field.appendChild(makeElement("small", "", label));
      field.appendChild(makeElement("span", "", value == null || value === "" ? "ثبت نشده" : String(value)));
      grid.appendChild(field);
    });
    detail.appendChild(grid);
    [imageUrl, String(item.image_url_2 || item.photo_url_2 || "").trim()].filter(url => /^https:\/\//i.test(url)).forEach((url,index) => {
      const image = document.createElement("img");
      image.className = "admin-member-listing-full-photo";
      image.alt = "تصویر " + (index + 1) + " آگهی";
      image.loading = "lazy";
      image.src = url;
      detail.appendChild(image);
    });
    if (item.invoice_available && isSuperAdmin()) {
      const actions = makeElement("div", "account-actions");
      actions.appendChild(invoiceActionButton(item.id));
      detail.appendChild(actions);
    }
    card.append(summary, detail);
    panel.appendChild(card);
  });
  const totalPages = Math.max(1, Number(pagination.total_pages) || 1);
  const page = Math.min(totalPages, Math.max(1, Number(pagination.page) || 1));
  if (totalPages > 1) {
    const nav = makeElement("div", "account-pagination");
    const prev = makeElement("button", "", "قبلی");
    prev.type = "button"; prev.disabled = page <= 1;
    prev.addEventListener("click", () => { adminMemberListingsPages[memberId] = page - 1; loadAdminMemberListings(memberId, panel); });
    const next = makeElement("button", "", "بعدی");
    next.type = "button"; next.disabled = page >= totalPages;
    next.addEventListener("click", () => { adminMemberListingsPages[memberId] = page + 1; loadAdminMemberListings(memberId, panel); });
    nav.append(prev, makeElement("span", "", `صفحه ${page.toLocaleString("fa-IR")} از ${totalPages.toLocaleString("fa-IR")}`), next);
    panel.appendChild(nav);
  }
}

async function updateAdminMemberRole(member, nextRole) {
  const previousRole = member.role || "user";
  if (!isSuperAdmin() || !["user","listing_manager","member_manager"].includes(nextRole)) return;
  if (nextRole === previousRole) return;
  const labels = ROLE_LABELS;
  const confirmed = window.confirm(
    "تغییر نقش این عضو تأیید شود؟\n\nعضو: " + (member.full_name || "بدون نام") +
    "\nنقش فعلی: " + (labels[previousRole] || previousRole) +
    "\nنقش جدید: " + labels[nextRole] +
    "\n\nاین تغییر دسترسی‌های مدیریتی عضو را فوراً تغییر می‌دهد."
  );
  if (!confirmed) {
    await loadAdminMembers();
    return;
  }
  try {
    const response = await fetch(LISTINGS_API, {
      method: "POST", cache: "no-store",
      headers: { "Content-Type": "application/json", "Accept": "application/json", "Authorization": `Bearer ${currentAuthSession.access_token}` },
      body: JSON.stringify({ action: "admin_member_role_update", member_id: member.id, role: nextRole })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.ok) throw new Error(result.error || "تغییر نقش انجام نشد.");
    showToast(result.preview ? "حالت آزمایشی: نقش ذخیره نشد." : (result.message || "نقش عضو تغییر کرد."));
    await loadAdminMembers();
  } catch (error) {
    showToast(error.message || "تغییر نقش ناموفق بود.");
    await loadAdminMembers();
  }
}

async function editAdminMember(member) {
  const fullName = window.prompt("نام و نام خانوادگی عضو:", member.full_name || "");
  if (fullName === null) return;
  const cleaned = fullName.trim();
  if (!cleaned) return showToast("نام و نام خانوادگی را وارد کنید.");
  await updateAdminMember(member, { full_name: cleaned, is_active: Boolean(member.is_active) });
}

async function updateAdminMember(member, changes) {
  const isStatusChange = changes.is_active !== Boolean(member.is_active);
  const question = isStatusChange
    ? (changes.is_active ? "حساب این عضو فعال شود؟" : "حساب این عضو غیرفعال شود؟")
    : "نام عضو به‌روزرسانی شود؟";
  if (!window.confirm(question)) return;
  try {
    const response = await fetch(LISTINGS_API, {
      method: "POST", cache: "no-store",
      headers: { "Content-Type": "application/json", "Accept": "application/json", "Authorization": `Bearer ${currentAuthSession.access_token}` },
      body: JSON.stringify({ action: "admin_member_update", member_id: member.id, ...changes })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.ok) throw new Error(result.error || "تغییر حساب انجام نشد.");
    showToast(result.preview ? "حالت آزمایشی: تغییری در حساب ذخیره نشد." : (result.message || "حساب عضو به‌روزرسانی شد."));
    if (!result.preview) await loadAdminMembers();
  } catch (error) {
    showToast(error.message || "عملیات ناموفق بود.");
  }
}

function renderAdminListingTables(box, items, superAdmin = true, listingManager = false) {
  const section = makeElement("section", "admin-status-section admin-listings-unified");
  const heading = makeElement("h3", "admin-status-title");
  heading.append(makeElement("span", "", accountQueryState.listings_status === "archive" ? "بایگانی آگهی‌ها" : accountQueryState.listings_status === "active" ? "آگهی‌های جاری" : "همه آگهی‌ها"));
  heading.append(makeElement("small", "", items.length.toLocaleString("fa-IR") + " آگهی در این صفحه · حداکثر ۱۶ کارت"));
  section.appendChild(heading);
  const grid = makeElement("div", "admin-listing-grid");
  items.forEach(item => {
    const temp = document.createElement("div");
    renderListingCards(temp, [item], superAdmin, listingManager);
    const sourceCard = temp.firstElementChild;
    const sourceHeading = sourceCard?.querySelector(".admin-listing-heading");
    const title = sourceHeading?.querySelector("strong")?.textContent || ("آگهی #" + item.id);
    const badge = sourceHeading?.querySelector(".admin-listing-status");
    const detailsButton = sourceCard?.querySelector(".admin-listing-toggle");
    const details = sourceCard?.querySelector(".admin-listing-extra");
    const actions = sourceCard?.querySelector(".account-actions");
    const card = makeElement("article", "admin-listing-grid-card");
    const photoUrl = String(item.image_url || item.photo_url || "").trim();
    if (photoUrl && /^https:\/\//i.test(photoUrl)) {
      const photo = document.createElement("img");
      photo.className = "admin-listing-grid-photo";
      photo.alt = "تصویر آگهی";
      photo.loading = "lazy";
      photo.src = photoUrl;
      photo.onerror = () => photo.remove();
      card.appendChild(photo);
    } else {
      card.appendChild(makeElement("div", "admin-listing-grid-placeholder", "بدون تصویر"));
    }
    const top = makeElement("div", "admin-listing-grid-top");
    top.append(makeElement("strong", "admin-listing-grid-title", title.replace(/^آگهی #\d+ · /, "")));
    if (badge) top.appendChild(badge);
    card.appendChild(top);
    const weight = item.weight == null || item.weight === "" ? "وزن اعلام نشده" : (item.weight + " " + (item.weight_unit === "soot" || item.weight_unit === "سوت" ? "سوت" : "گرم"));
    const city = [item.city, item.province].filter(Boolean).join("، ") || "موقعیت نامشخص";
    card.appendChild(makeElement("p", "admin-listing-grid-summary", `شناسه #${item.id} · ${weight} · ${city}`));
    if (detailsButton) card.appendChild(detailsButton);
    if (details) card.appendChild(details);
    if (actions) card.appendChild(actions);
    grid.appendChild(card);
  });
  section.appendChild(grid);
  box.appendChild(section);
  if (!items.length) box.appendChild(makeElement("p", "account-empty", "آگهی‌ای با این فیلتر پیدا نشد."));
}

function renderAccountProfile() {
  const box = document.getElementById("accountProfile");
  if (!box) return;
  box.replaceChildren();
  const profile = currentUserProfile || {};
  box.appendChild(makeElement("h3", "admin-members-title", "اطلاعات حساب کاربری"));
  box.appendChild(makeElement("p", "account-summary", "اطلاعات ثبت‌شده حساب شما در زرین ماه"));
  const grid = makeElement("div", "account-profile-grid");
  [["نام کاربری",profile.username],["ایمیل",profile.email || currentAuthSession?.user?.email || "ثبت نشده"],["نام و نام خانوادگی",profile.full_name],["شماره تماس",profile.mobile || currentAuthSession?.user?.phone || "ثبت نشده"],["کد ملی",profile.national_id],["استان",profile.province],["شهر",profile.city],["نشانی",profile.address]].forEach(([label,value]) => {
    const item = makeElement("div", "account-profile-field");
    const valueElement = makeElement("strong","",value || "ثبت نشده");
    if (label === "شماره تماس" && value) {
      valueElement.setAttribute("dir", "ltr");
      valueElement.style.direction = "ltr";
      valueElement.style.unicodeBidi = "isolate";
      valueElement.style.textAlign = "right";
    }
    item.append(makeElement("small","",label),valueElement);
    grid.appendChild(item);
  });
  box.appendChild(grid);
  box.appendChild(makeElement("p","account-summary",profileReady ? "اطلاعات حساب شما تکمیل است." : "برای استفاده از همه امکانات خرید و فروش، اطلاعات حساب خود را تکمیل کنید."));
  const edit = makeElement("button","btn","ویرایش اطلاعات کاربر");
  edit.type = "button"; edit.addEventListener("click",editUserProfile); box.appendChild(edit);
}


function paymentStatusLabel(status) {
  return ({awaiting_receipt:"در انتظار ثبت رسید",under_review:"در انتظار بررسی مدیر",approved:"پرداخت تأیید شد",rejected:"رسید نیازمند اصلاح",cancelled:"لغوشده",expired:"منقضی‌شده",gateway_pending:"در انتظار درگاه",gateway_failed:"پرداخت ناموفق"})[status] || "نامشخص";
}
function createPaymentSubmissionCard(order, config) {
  const card=makeElement("section","account-item payment-submit-card");
  card.appendChild(makeElement("strong","","پرداخت کارت‌به‌کارت · سفارش #"+order.id));
  card.appendChild(makeElement("p","","مبلغ قابل پرداخت: "+Number(order.amount_toman||0).toLocaleString("fa-IR")+" تومان"));
  const bank=makeElement("div","account-deadline"); bank.appendChild(makeElement("small","","شماره کارت مقصد"));
  const number=makeElement("strong",""); number.style.direction="ltr"; number.style.textAlign="right";
  number.textContent=String(config.card_number||"").replace(/\D/g,"").replace(/(\d{4})(?=\d)/g,"$1 ـ ");
  bank.appendChild(number); bank.appendChild(makeElement("small","","به نام: "+(config.card_owner||"—"))); card.appendChild(bank);
  if(config.instructions)card.appendChild(makeElement("p","",config.instructions));
  const form=document.createElement("form"); form.style.display="grid"; form.style.gap="9px";
  const payer=document.createElement("input"); payer.name="payer_name"; payer.required=true; payer.maxLength=100; payer.placeholder="نام پرداخت‌کننده";
  const tracking=document.createElement("input"); tracking.name="tracking_code"; tracking.required=true; tracking.maxLength=100; tracking.placeholder="شماره پیگیری / مرجع بانکی";
  const file=document.createElement("input"); file.name="payment_receipt"; file.type="file"; file.required=true; file.accept="image/jpeg,image/png,image/webp,application/pdf";
  [payer,tracking,file].forEach(input=>{input.style.width="100%";input.style.padding="10px";input.style.border="1px solid var(--line)";input.style.borderRadius="9px";input.style.background="#0d151b";input.style.color="var(--text)";form.appendChild(input);});
  const submit=makeElement("button","btn","ارسال رسید برای بررسی مدیر");submit.type="submit";form.appendChild(submit);
  const status=makeElement("p","account-summary","پس از بررسی و تأیید مدیر، آگهی برای بررسی انتشار آماده می‌شود.");form.appendChild(status);
  form.addEventListener("submit",async event=>{
    event.preventDefault(); if(!currentAuthSession?.access_token)return openAuthModal();
    if(!file.files?.[0]){status.textContent="تصویر یا PDF رسید را انتخاب کنید.";return;}
    const fd=new FormData();fd.append("action","submit_payment_receipt");fd.append("payment_order_id",String(order.id));fd.append("amount_toman",String(order.amount_toman));fd.append("payer_name",payer.value.trim());fd.append("tracking_code",tracking.value.trim());fd.append("payment_receipt",file.files[0],file.files[0].name);
    submit.disabled=true;submit.textContent="در حال ارسال رسید…";status.textContent="در حال بارگذاری امن رسید…";
    try{const response=await fetch(LISTINGS_API,{method:"POST",headers:{Authorization:"Bearer "+currentAuthSession.access_token},body:fd,cache:"no-store"});const result=await response.json().catch(()=>({}));if(!response.ok||!result.ok)throw new Error(result.error||"ثبت رسید ناموفق بود.");showToast(result.message||"رسید ارسال شد.");await loadAccountPanel();}
    catch(error){status.textContent=error.message||"ارسال رسید ناموفق بود.";}
    finally{submit.disabled=false;submit.textContent="ارسال رسید برای بررسی مدیر";}
  });
  card.appendChild(form);return card;
}
function renderSellerPackages(data){
  const box=document.getElementById("accountPackages");if(!box)return;box.replaceChildren();
  box.appendChild(makeElement("h3","admin-members-title","طرح‌های اشتراکی فروشندگان"));
  box.appendChild(makeElement("p","account-summary","با خرید اشتراک، سقف آگهی فعال حساب شما مطابق طرح انتخابی افزایش پیدا می‌کند. اشتراک پس از تأیید رسید توسط مدیر فعال می‌شود."));
  const subscriptions=Array.isArray(data.seller_subscriptions)?data.seller_subscriptions:[];
  const active=subscriptions.find(item=>item.status==="active"&&new Date(item.ends_at).getTime()>Date.now());
  if(active){
    const current=makeElement("section","account-item");
    current.appendChild(makeElement("strong","","اشتراک فعال شما: "+active.package_name));
    current.appendChild(makeElement("p","","سقف آگهی فعال: "+Number(active.listing_limit).toLocaleString("fa-IR")+" · پایان اعتبار: "+formatRequestDateTime(active.ends_at)));
    box.appendChild(current);
  }else{
    box.appendChild(makeElement("p","account-empty","در حال حاضر اشتراک فعالی ندارید. می‌توانید یکی از طرح‌های زیر را انتخاب کنید."));
  }
  const packages=Array.isArray(data.seller_packages)?data.seller_packages:[];
  if(!packages.length){box.appendChild(makeElement("p","account-empty","در حال حاضر طرح اشتراکی فعالی برای خرید وجود ندارد."));return;}
  const grid=makeElement("div","seller-package-grid");
  packages.forEach(plan=>{
    const card=makeElement("article","seller-package-card");
    card.appendChild(makeElement("h4","",plan.name||"طرح فروشنده"));
    card.appendChild(makeElement("div","seller-package-price",Number(plan.price_toman||0).toLocaleString("fa-IR")+" تومان"));
    card.appendChild(makeElement("p","","تا "+Number(plan.listing_limit||0).toLocaleString("fa-IR")+" آگهی فعال"));
    card.appendChild(makeElement("p","",Number(plan.duration_days||0).toLocaleString("fa-IR")+" روز اعتبار"));
    const buy=makeElement("button","btn","انتخاب و خرید طرح");buy.type="button";
    const payment=data.payment_config||{};
    buy.disabled=!payment.enabled||!payment.card_number||!payment.card_owner;
    if(buy.disabled)buy.title="پرداخت اشتراک هنوز توسط مدیر فعال نشده است.";
    buy.addEventListener("click",()=>createSellerPackageOrder(plan.code,buy));
    card.appendChild(buy);grid.appendChild(card);
  });
  box.appendChild(grid);
  if(!(data.payment_config||{}).enabled)box.appendChild(makeElement("p","account-summary","خرید اشتراک پس از فعال‌سازی کارت‌به‌کارت توسط مدیر امکان‌پذیر می‌شود."));
}
async function createSellerPackageOrder(code,button){
  if(!currentAuthSession?.access_token)return openAuthModal();
  if(!code)return;
  button.disabled=true;const old=button.textContent;button.textContent="در حال ایجاد سفارش…";
  try{
    const fd=new FormData();fd.append("action","create_seller_package_order");fd.append("package_code",code);
    const response=await fetch(LISTINGS_API,{method:"POST",headers:{Authorization:"Bearer "+currentAuthSession.access_token},body:fd,cache:"no-store"});
    const result=await response.json().catch(()=>({}));
    if(!response.ok||!result.ok)throw new Error(result.error||"ایجاد سفارش اشتراک ناموفق بود.");
    showToast(result.message||"سفارش اشتراک ایجاد شد.");
    await loadAccountPanel();showAccountTab("payments");
  }catch(error){showToast(error.message||"خرید اشتراک انجام نشد.");}
  finally{button.disabled=false;button.textContent=old;}
}

function renderAccountPayments(data){
  const box=document.getElementById("accountPayments");if(!box)return;box.replaceChildren();
  box.appendChild(makeElement("h3","admin-members-title","پرداخت‌های من"));
  box.appendChild(makeElement("p","account-summary","رسیدهای کارت‌به‌کارت، وضعیت بررسی و سوابق پرداخت شما"));
  const orders=Array.isArray(data.payment_orders)?data.payment_orders:[];
  if(!orders.length){box.appendChild(makeElement("p","account-empty","هنوز سفارش پرداختی برای حساب شما ثبت نشده است."));return;}
  orders.forEach(order=>{
    const card=makeElement("section","account-item"),heading=makeElement("div","admin-listing-heading");
    heading.append(makeElement("strong","","سفارش #"+order.id+" · "+(order.purpose==="package_purchase"?(order.package_name||"بسته فروشنده"):"هزینه ثبت آگهی")),makeElement("span","admin-request-status "+(order.status==="approved"?"approved":order.status==="rejected"?"rejected":"pending"),paymentStatusLabel(order.status)));
    card.appendChild(heading);card.appendChild(makeElement("p","","مبلغ: "+Number(order.amount_toman||0).toLocaleString("fa-IR")+" تومان · تاریخ: "+formatRequestDateTime(order.created_at)));
    if(order.tracking_code)card.appendChild(makeElement("p","","شماره پیگیری: "+order.tracking_code));
    if(order.status==="under_review")card.appendChild(makeElement("p","account-summary","رسید شما دریافت شده و در صف بررسی مدیر است."));
    if(order.status==="approved")card.appendChild(makeElement("p","account-summary",order.purpose==="package_purchase"?"پرداخت تأیید شد و اشتراک فروشندگی شما فعال شده است.":"پرداخت تأیید شد. آگهی شما اکنون در انتظار بررسی و انتشار مدیر است."));
    if(order.status==="rejected")card.appendChild(makeElement("p","account-summary","علت رد رسید: "+(order.rejection_reason||"لطفاً رسید صحیح را دوباره ارسال کنید.")));
    if(["awaiting_receipt","rejected"].includes(order.status)){const meta=order.metadata||{};const config={...(data.payment_config||{}),card_number:meta.payment_card_number||data.payment_config?.card_number||"",card_owner:meta.payment_card_owner||data.payment_config?.card_owner||"",instructions:meta.payment_instructions||data.payment_config?.instructions||""};if(config.card_number&&config.card_owner)card.appendChild(createPaymentSubmissionCard(order,config));else card.appendChild(makeElement("p","account-empty","اطلاعات کارت‌به‌کارت فعلاً در دسترس نیست؛ با پشتیبانی تماس بگیرید."));}
    box.appendChild(card);
  });
}

function renderAccountPanel(data) {
  const listingsBox = document.getElementById("accountListings");
  const requestsBox = document.getElementById("accountRequests");
  const adminBox = document.getElementById("accountAdmin");
  const paymentsBox = document.getElementById("accountPayments");
  [listingsBox, requestsBox, adminBox, paymentsBox].filter(Boolean).forEach(box => box.replaceChildren());
  const admin = data.role === "admin";
  const listingManager = data.role === "listing_manager";
  const hasManagementAccess = ["admin","listing_manager","member_manager"].includes(data.role);
  const adminButton = document.getElementById("adminWorkspaceButton");
  if (adminButton) adminButton.style.display = hasManagementAccess ? "inline-block" : "none";
  const pagination = data.pagination || {};
  const listingsPage = pagination.listings || { page: 1, total: data.listings.length, total_pages: 1, status: "all" };
  const requestsPage = pagination.requests || { page: 1, total: data.purchase_requests.length, total_pages: 1, status: "all" };
  startAccountDeadlineClock(data.server_now);

  appendAccountToolbar(listingsBox, "listings", listingsPage);
  listingsBox.appendChild(makeElement("p", "account-summary", `نمایش ${data.listings.length.toLocaleString("fa-IR")} از ${Number(listingsPage.total || 0).toLocaleString("fa-IR")} آگهی`));
  listingsBox.appendChild(makeElement("p", "admin-overview-note", "در فهرست جاری فقط آگهی‌های در انتظار بررسی و منتشرشده نمایش داده می‌شوند. آگهی‌های فروخته‌شده، ردشده یا حذف‌شده در بایگانی باقی می‌مانند و از بین نمی‌روند."));
  renderListingCards(listingsBox, data.listings, admin, listingManager);
  renderAccountPayments(data);
  renderSellerPackages(data);
  appendAccountPagination(listingsBox, "listings", listingsPage);

  const requestHeading = makeElement("div", "account-request-heading");
  const requestHeadingText = makeElement("div", "");
  requestHeadingText.append(
    makeElement("h3", "", "درخواست‌های خرید"),
    makeElement("p", "", "پیگیری درخواست‌ها و پاسخ فروشنده")
  );
  requestHeading.append(
    requestHeadingText,
    makeElement("span", "account-request-total", `${Number(requestsPage.total || 0).toLocaleString("fa-IR")} درخواست ثبت‌شده`)
  );
  requestsBox.appendChild(requestHeading);
  appendAccountToolbar(requestsBox, "requests", requestsPage);
  requestsBox.appendChild(makeElement("p", "account-summary account-request-count", `نمایش ${data.purchase_requests.length.toLocaleString("fa-IR")} درخواست در این صفحه از ${Number(requestsPage.total || 0).toLocaleString("fa-IR")} مورد`));
  const requestGrid = makeElement("div", "admin-request-grid");
  if (data.purchase_requests.length > 0 && data.purchase_requests.length < 4) requestGrid.classList.add("has-fewer-requests");
  if (!data.purchase_requests.length) requestsBox.appendChild(makeElement("p", "account-empty", "درخواستی با این شرایط پیدا نشد."));
  data.purchase_requests.forEach(item => {
    const card = makeElement("div", "admin-request-card");
    const cardHeading = makeElement("div", "admin-request-card-heading");
    const statusClass = ["pending","approved","paid","rejected","expired","forwarded"].includes(item.status) ? item.status : "";
    cardHeading.append(
      makeElement("strong", "", `${item.is_seller_request ? "درخواست برای آگهی شما" : "درخواست خرید"} · ${item.listing_title || "آگهی شماره " + item.listing_id}`),
      makeElement("span", "admin-request-status " + statusClass, accountStatusLabel(item.status))
    );
    card.appendChild(cardHeading);
    card.appendChild(makeElement("p", "admin-request-meta", "ثبت درخواست: " + formatRequestDateTime(item.created_at) + " · تهران"));
    if (item.is_seller_request) {
      card.appendChild(makeElement("p", "", `نام خریدار: ${item.buyer_name || "—"}`));
      if (item.message) card.appendChild(makeElement("p", "", `پیام: ${item.message}`));
      if (item.status === "pending") {
        const actions = makeElement("div", "account-actions");
        actions.append(
          accountActionButton("تأیید درخواست", "approve", item.id, "request"),
          accountActionButton("رد درخواست", "reject", item.id, "request", true)
        );
        card.appendChild(actions);
      }
      if (item.status === "approved") {
        card.appendChild(makeElement("p", "account-summary", "درخواست توسط فروشنده تأیید شده است."));
      }
    } else if (admin || listingManager) {
      card.appendChild(makeElement("p", "", `خریدار: ${item.buyer_name || "—"} · تماس: ${item.buyer_mobile || "—"}`));
      if (item.status === "approved") {
        card.appendChild(makeElement("p", "account-summary", "فروشنده درخواست را تأیید کرده است؛ اطلاعات تماس برای خریدار نمایش داده می‌شود."));
      }
    } else {
      if (item.status === "approved") {
        card.appendChild(makeElement("p", "account-summary", item.seller_contact
          ? "درخواست شما تأیید شده است. برای هماهنگی، با فروشنده تماس بگیرید و معامله را در طلافروشی معتبر انجام دهید."
          : "درخواست شما تأیید شده است؛ اطلاعات تماس هنوز در دسترس نیست. برای پیگیری با پشتیبانی زرین ماه تماس بگیرید."));
        if (item.seller_contact) {
          const contact = makeElement("a", "account-action", "تماس با فروشنده: " + item.seller_contact);
          contact.href = "tel:" + String(item.seller_contact).replace(/[^+0-9]/g, "");
          card.appendChild(contact);
        }
      }
      if (item.status === "rejected") {
        if (item.rejection_reason_label) card.appendChild(makeElement("p", "account-summary", "علت رد درخواست: " + item.rejection_reason_label));
        if (item.rejection_reason_text) card.appendChild(makeElement("p", "account-summary", "توضیح فروشنده: " + item.rejection_reason_text));
        if (!item.rejection_reason_label && !item.rejection_reason_text) card.appendChild(makeElement("p", "account-summary", "فروشنده بدون ذکر علت، درخواست را رد کرده است."));
      }
      if (item.status === "paid") {
        card.appendChild(makeElement("p", "account-summary", item.seller_contact ? `شماره تماس فروشنده: ${item.seller_contact}` : "پرداخت ثبت شده است؛ برای دریافت اطلاعات تماس با پشتیبانی تماس بگیرید."));
      }
      if (item.status === "pending") card.appendChild(makeElement("p", "account-summary", "در انتظار پاسخ فروشنده هستید؛ فعلاً نیازی به پرداخت نیست."));
    }
    requestGrid.appendChild(card);
  });
  if (data.purchase_requests.length) requestsBox.appendChild(requestGrid);
  appendAccountPagination(requestsBox, "requests", requestsPage);

  if (admin || listingManager) {
    adminBox.appendChild(makeElement("p", "account-summary", `کل آگهی‌ها: ${Number(listingsPage.total || 0).toLocaleString("fa-IR")} · درخواست‌های خرید: ${Number(requestsPage.total || 0).toLocaleString("fa-IR")} · در این صفحه: ${data.listings.filter(item => item.status === "pending" && !item.deleted_at).length.toLocaleString("fa-IR")} آگهی در انتظار بررسی`));
    appendAccountToolbar(adminBox, "listings", listingsPage);
    renderAdminListingTables(adminBox, data.listings, admin, listingManager);
    appendAccountPagination(adminBox, "listings", listingsPage);
  }
}

async function loadAccountPanel() {
  if (!currentAuthSession?.access_token || !profileReady || accountLoading) return;
  accountLoading = true;
  const boxes = ["accountListings", "accountRequests", "accountAdmin", "accountPayments"].map(id => document.getElementById(id)).filter(Boolean);
  boxes.forEach(box => box.replaceChildren(makeElement("p", "account-empty", "در حال دریافت اطلاعات…")));
  try {
    const params = new URLSearchParams({ action: "account", ...accountQueryState });
    const response = await fetch("/api/account-native?" + params.toString(), {
      cache: "no-store",
      headers: { "Accept": "application/json", "Authorization": `Bearer ${currentAuthSession.access_token}` }
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.ok) throw new Error(result.error || "دریافت اطلاعات حساب ناموفق بود.");
    if (currentAuthSession?.user?.id !== result.profile?.id) return;
    const activeAccountTab = document.querySelector(".account-tab.active")?.dataset.accountTab || "profile";
    accountDataCache = result;
    adminMembersLoaded = false;
    renderAccountPanel(result);
    renderAccountProfile();
    showAccountTab(activeAccountTab);
    await loadAccountNotifications();
    startAccountNotificationPolling();
  } catch (error) {
    boxes[0].replaceChildren(makeElement("p", "account-empty", error.message || "دریافت اطلاعات ناموفق بود."));
  } finally {
    accountLoading = false;
  }
}

async function runAccountAction(kind, action, id) {
  if (!currentAuthSession?.access_token) return openAuthModal();
  const descriptions = {
    publish: "آگهی منتشر شود؟", reject: "آگهی رد شود؟", sold: "وضعیت آگهی به فروخته‌شده تغییر کند؟",
    delete: "آگهی به‌صورت نرم‌افزاری حذف شود؟", restore: "آگهی بازیابی و برای بررسی مجدد به حالت انتظار برگردد؟",
    forward: "درخواست خرید به‌عنوان بررسی‌شده علامت‌گذاری شود؟",
    approve: "درخواست خرید را تأیید می‌کنید؟"
  };
  let rejectionReasonCode = "";
  let rejectionReasonLabel = "";
  let rejectionReasonText = "";
  if (kind === "listing" && action === "reject" && canManageListings()) {
    const choices = [
      ["multiple_items", "در هر آگهی فقط یک کالای طلا مجاز است؛ چند کالا را در آگهی‌های جداگانه ثبت کنید."],
      ["unclear_photos", "تصاویر آگهی واضح یا کافی نیستند؛ لطفاً تصاویر روشن و واقعی بارگذاری کنید."],
      ["missing_invoice", "فاکتور یا مدرک لازم برای این کالا ارائه نشده است."],
      ["missing_details", "اطلاعات ضروری مانند وزن، عیار یا مشخصات کالا ناقص است."],
      ["incorrect_information", "اطلاعات آگهی با تصاویر یا مشخصات کالا مطابقت ندارد."],
      ["prohibited_content", "محتوای آگهی با قوانین انتشار زرین ماه مغایرت دارد."],
      ["other", "سایر موارد"]
    ];
    const menu = "دلیل رد آگهی را انتخاب کنید (شماره گزینه):\n\n" +
      choices.map((item, index) => (index + 1) + ". " + item[1]).join("\n");
    const selected = window.prompt(menu, "");
    if (selected === null) return;
    const choiceNumber = Number(selected.trim());
    if (!Number.isInteger(choiceNumber) || choiceNumber < 1 || choiceNumber > choices.length) {
      showToast("برای رد آگهی باید یکی از دلایل را انتخاب کنید.");
      return;
    }
    rejectionReasonCode = choices[choiceNumber - 1][0];
    rejectionReasonLabel = choices[choiceNumber - 1][1];
    const detail = window.prompt(
      choiceNumber === choices.length
        ? "لطفاً دلیل رد را توضیح دهید (الزامی):"
        : "توضیح تکمیلی برای فروشنده (اختیاری):",
      ""
    );
    if (detail === null) return;
    rejectionReasonText = detail.trim().slice(0, 500);
    if (choiceNumber === choices.length && !rejectionReasonText) {
      showToast("برای گزینه سایر موارد، نوشتن توضیح الزامی است.");
      return;
    }
  } else if (kind === "request" && action === "reject") {
    const choices = [
      ["sold_to_other", "کالا قبلاً به خریدار دیگری فروخته شده است"],
      ["other_request_accepted", "درخواست خریدار دیگری زودتر تأیید شده است"],
      ["unavailable", "کالا دیگر موجود نیست"],
      ["terms_changed", "قیمت یا شرایط فروش تغییر کرده است"],
      ["seller_withdrew", "فعلاً از فروش کالا منصرف شده‌ام"],
      ["unable_to_complete", "در حال حاضر امکان انجام معامله وجود ندارد"],
      ["other", "سایر موارد"]
    ];
    const menu = "علت رد درخواست (اختیاری)؛ شماره گزینه را وارد کن یا خالی بگذار:\n\n" +
      choices.map((item, index) => (index + 1) + ". " + item[1]).join("\n");
    const selected = window.prompt(menu, "");
    if (selected === null) return;
    const choiceNumber = Number(selected.trim());
    if (selected.trim() && (!Number.isInteger(choiceNumber) || choiceNumber < 1 || choiceNumber > choices.length)) {
      showToast("شماره گزینه معتبر نیست؛ دوباره تلاش کن.");
      return;
    }
    if (choiceNumber) {
      rejectionReasonCode = choices[choiceNumber - 1][0];
      rejectionReasonLabel = choices[choiceNumber - 1][1];
      const detail = window.prompt("اگر توضیح تکمیلی داری بنویس (اختیاری):", "");
      if (detail === null) return;
      rejectionReasonText = detail.trim().slice(0, 500);
    }
  } else if (!window.confirm(descriptions[action] || "این عملیات انجام شود؟")) {
    return;
  }
  const payload = kind === "request"
    ? { action: action === "approve" || action === "reject" ? "seller_purchase_action" : "admin_purchase_action", request_id: id, request_action: action, rejection_reason_code: rejectionReasonCode, rejection_reason_label: rejectionReasonLabel, rejection_reason_text: rejectionReasonText }
    : { action: canManageListings() ? "admin_listing_action" : "owner_listing_action", listing_id: id, listing_action: action, rejection_reason_code: rejectionReasonCode, rejection_reason_label: rejectionReasonLabel, rejection_reason_text: rejectionReasonText };
  try {
    const response = await fetch(LISTINGS_API, {
      method: "POST", cache: "no-store",
      headers: { "Content-Type": "application/json", "Accept": "application/json", "Authorization": `Bearer ${currentAuthSession.access_token}` },
      body: JSON.stringify(payload)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.ok) throw new Error(result.error || "عملیات انجام نشد.");
    showToast(result.preview ? "حالت آزمایشی: تغییری ذخیره نشد." : (result.message || "عملیات انجام شد."));
    if (!result.preview) await loadAccountPanel();
  } catch (error) {
    showToast(error.message || "عملیات ناموفق بود.");
  }
}

async function startPurchasePayment(requestId) {
  if (!currentAuthSession?.access_token) return openAuthModal();
  try {
    const response = await fetch(LISTINGS_API, {
      method: "POST",
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "Authorization": `Bearer ${currentAuthSession.access_token}`
      },
      body: JSON.stringify({
        action: "create_purchase_payment",
        request_id: requestId,
        return_url: window.location.origin
      })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.ok) throw new Error(result.error || "ایجاد پرداخت ناموفق بود.");
    if (!result.payment_url) throw new Error("نشانی درگاه پرداخت دریافت نشد.");
    window.location.assign(result.payment_url);
  } catch (error) {
    showToast(error.message || "اتصال به درگاه پرداخت برقرار نشد.");
  }
}

async function initializeAuth() {
  try {
    const client = await supabaseReady;
    const { data, error } = await client.auth.getSession();
    if (error) console.error('Could not restore auth session:', error);
    updateAuthUI(data?.session || null);
    client.auth.onAuthStateChange((_event, session) => updateAuthUI(session));
  } catch (error) {
    // Authentication is optional for public browsing; never let its CDN block prices or listings.
    console.error('Supabase authentication initialization failed:', error);
    updateAuthUI(null);
  }
}


let liveListings = [];
let currentFilter = 'all';
let storeCityOverride; // undefined = use saved/profile location; empty = no city selected.
let storeProvinceDraft = '';
let previewUrl = null;
let listingsLoading = false;
let selectedPurchaseListingId = null;

function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(window.toastTimer);
  window.toastTimer = setTimeout(() => {
    toast.classList.remove('show');
  }, 3500);
}

function resetSellerFormForCreate() {
  editingListingId = null;
  const form = document.getElementById("sellerForm");
  form.reset();
  form.style.display = "block";
  document.getElementById("sellerResult").style.display = "none";
  document.querySelector("#sellerModal .modal-head h2").textContent = "ثبت آگهی فروش طلا";
  const submit = form.querySelector('button[type="submit"]');
  submit.textContent = "ثبت آگهی";
  photoInputs.forEach((input, index) => {
    input.required = index === 0;
    photoPreviews[index].removeAttribute("src");
    photoPreviews[index].classList.remove("show");
    photoStatuses[index].textContent = "هنوز عکسی انتخاب نشده است.";
    photoRemoveButtons[index].style.display = "none";
  });
  invoiceInput.required = true;
  invoiceStatus.textContent = "هنوز فاکتوری انتخاب نشده است.";
  document.getElementById("invoiceConfirm").checked = false;
  updateItemFields();
  updatePricingFields();
}

function openListingEditor(item) {
  if (!currentAuthSession || !profileReady) {
    showToast("برای ویرایش آگهی ابتدا وارد حساب کاربری شوید.");
    return openAuthModal();
  }
  if (!item || !["pending", "published"].includes(item.status) || item.deleted_at) {
    showToast("این آگهی در حال حاضر قابل ویرایش نیست.");
    return;
  }
  editingListingId = item.id;
  const form = document.getElementById("sellerForm");
  form.reset();
  form.style.display = "block";
  document.getElementById("sellerResult").style.display = "none";
  document.querySelector("#sellerModal .modal-head h2").textContent = "ویرایش آگهی فروش طلا";
  const submit = form.querySelector('button[type="submit"]');
  submit.textContent = "ذخیره و ارسال برای بررسی مجدد";

  document.getElementById("sellerName").value = currentUserProfile?.full_name || item.seller_name || "";
  document.getElementById("sellerPhone").value = currentAuthSession.user.phone || currentUserProfile?.mobile || item.seller_mobile || "";
  provinceSelect.value = item.province || "";
  provinceSelect.dispatchEvent(new Event("change"));
  citySelect.value = item.city || "";

  const productType = String(item.product_type || "");
  let category = "jewelry";
  let subtype = "";
  if (productType.includes("پارسیان")) {
    category = "parsian";
  } else if (productType.includes("آب‌شده") || productType.includes("آب شده")) {
    category = "melted";
  } else {
    const coinMatch = Object.entries({
      "تمام سکه امامی": "سکه تمام امامی",
      "تمام سکه بهار آزادی": "سکه تمام بهار آزادی",
      "نیم سکه": "نیم‌سکه",
      "ربع سکه": "ربع‌سکه",
      "سکه یک گرمی بانک مرکزی": "سکه یک گرمی بانک مرکزی",
      "سایر سکه‌ها": "سایر سکه‌ها"
    }).find(([, value]) => value === productType);
    if (coinMatch) {
      category = "coin";
      subtype = coinMatch[0];
    } else {
      subtype = Object.entries({
        "انگشتر": "انگشتر طلا", "گوشواره": "گوشواره طلا", "النگو": "النگو طلا",
        "زنجیر": "زنجیر طلا", "گردنبند": "گردنبند طلا", "دستبند": "دستبند طلا",
        "پابند": "پابند طلا", "آویز": "آویز طلا", "سایر زیورآلات": "زیورآلات طلا"
      }).find(([, value]) => value === productType)?.[0] || "سایر زیورآلات";
    }
  }
  itemSelect.value = category;
  updateItemFields();
  if (category === "jewelry") document.getElementById("jewelryType").value = subtype;
  if (category === "coin") document.getElementById("coinType").value = subtype;
  if (category === "parsian") document.getElementById("parsianWeight").value = item.weight ?? "";
  else document.getElementById("sellerWeight").value = item.weight ?? "";
  document.getElementById("sellerKarat").value = item.purity || "";

  pricingSelect.value = item.pricing_method || "";
  updatePricingFields();
  if (item.pricing_method === "fixed") document.getElementById("fixedPrice").value = item.price ?? "";
  if (item.pricing_method === "percent") document.getElementById("pricePercent").value = item.pricing_value ?? "";
  if (item.pricing_method === "amount") document.getElementById("priceAmount").value = item.pricing_value ?? "";
  document.getElementById("sellerDescription").value = item.description || "";

  photoInputs.forEach((input, index) => {
    input.required = false;
    const url = index === 0 ? (item.image_url || item.photo_url) : (item.image_url_2 || item.photo_url_2);
    if (url && /^https:\/\//i.test(url)) {
      photoPreviews[index].src = url;
      photoPreviews[index].classList.add("show");
      photoStatuses[index].textContent = "عکس فعلی حفظ می‌شود؛ برای جایگزینی، عکس جدید انتخاب کنید.";
    } else {
      photoPreviews[index].removeAttribute("src");
      photoPreviews[index].classList.remove("show");
      photoStatuses[index].textContent = "برای این بخش عکسی ثبت نشده است؛ عکس انتخاب کنید.";
    }
    photoRemoveButtons[index].style.display = "none";
  });
  invoiceInput.required = !item.invoice_available;
  invoiceStatus.textContent = item.invoice_available
    ? "فاکتور فعلی به‌صورت خصوصی حفظ می‌شود؛ در صورت نیاز می‌توانید فاکتور جدید بارگذاری کنید."
    : "برای این آگهی فاکتور ثبت‌شده‌ای پیدا نشد؛ بارگذاری فاکتور جدید الزامی است.";
  document.getElementById("invoiceConfirm").checked = true;
  // Close the account drawer first so its higher stacking layer cannot cover the editor.
  closeModal("authModal");
  document.getElementById("sellerModal").classList.add("show");
}

function openSeller() {
  if (!currentAuthSession) {
    showToast("برای ثبت آگهی ابتدا وارد حساب کاربری شوید.");
    openAuthModal();
    return;
  }
  if (!profileReady) { location.href = '/account'; return; }
  const sellerContactPhone = currentAuthSession.user.phone || currentUserProfile?.mobile || '';
  if (!sellerContactPhone) {
    showToast('شماره تماس در پروفایل ثبت نشده است؛ ابتدا پروفایل را ویرایش و ذخیره کنید.');
    editUserProfile();
    return;
  }
  resetSellerFormForCreate();
  document.getElementById("sellerPhone").value = sellerContactPhone;
  document.getElementById("sellerName").value = currentUserProfile.full_name;
  document.getElementById("sellerModal").classList.add("show");
}

function openPurchase(item) {
  if (!currentAuthSession) {
    showToast("برای ثبت درخواست خرید ابتدا وارد حساب کاربری شوید.");
    openAuthModal();
    return;
  }
  if (!profileReady) { location.href = '/account'; return; }
  if (!item || String(item.status || "").toLowerCase() !== "published") {
    showToast('این آگهی دیگر برای خرید در دسترس نیست.');
    return;
  }
  selectedPurchaseListingId = item.id;
  document.getElementById('buyerName').value = currentUserProfile.full_name;
  document.getElementById('purchaseProductTitle').textContent =
    `${item.product_type || item.item_type || 'محصول طلا'} — ${item.price || 'قیمت اعلام نشده'}`;
  document.getElementById('purchaseForm').style.display = 'block';
  document.getElementById('purchaseResult').style.display = 'none';
  document.getElementById('purchaseForm').reset();
  document.getElementById('purchaseModal').classList.add('show');
}

function closeModal(id) {
  document.getElementById(id).classList.remove('show');
  document.getElementById(id).setAttribute('aria-hidden', 'true');
  if (id === 'authModal') document.body.classList.remove('account-drawer-open');
}

function showTerms(event) {
  event.preventDefault();
  document.getElementById('termsModal').classList.add('show');
}

document.querySelectorAll('.modal-wrap').forEach(modal => {
  modal.addEventListener('click', event => {
    if (event.target === modal) modal.classList.remove('show');
  });
});

document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    document.querySelectorAll('.modal-wrap').forEach(modal => {
      modal.classList.remove('show');
    });
  }
});

function getListingType(item) {
  const type = String(item.product_type || item.item_type || '').trim();

  if (type.includes('سکه') || type.includes('پارسیان')) return 'coin';
  if (type.includes('انگشتر')) return 'ring';

  if (type.includes('دستبند') || type.includes('النگو')) {
    return 'bracelet';
  }

  if (
    type.includes('گردنبند') ||
    type.includes('گوشواره') ||
    type.includes('زنجیر') ||
    type.includes('آویز') ||
    type.includes('پابند')
  ) {
    return 'necklace';
  }

  return 'all';
}

function makeElement(tag, className, content) {
  const element = document.createElement(tag);

  if (className) element.className = className;
  if (content !== undefined && content !== null) {
    element.textContent = String(content);
  }

  return element;
}

function openListingGallery(item, galleryUrls, initialIndex = 0) {
  if (!Array.isArray(galleryUrls) || !galleryUrls.length) return;
  let activeIndex = Math.max(0, Math.min(initialIndex, galleryUrls.length - 1));
  const previousOverflow = document.body.style.overflow;
  const modal = makeElement('div', 'product-gallery-modal');
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', 'نمایش تصاویر آگهی');
  const dialog = makeElement('div', 'product-gallery-dialog');
  const close = makeElement('button', 'product-gallery-close', '×');
  close.type = 'button';
  close.setAttribute('aria-label', 'بستن تصاویر');
  const stage = makeElement('div', 'product-gallery-stage');
  const photo = document.createElement('img');
  photo.alt = item.product_type || item.item_type || 'تصویر محصول طلا';
  photo.decoding = 'async';
  const thumbs = makeElement('div', 'product-gallery-thumbs');
  const caption = makeElement('div', 'product-gallery-caption');
  const prev = makeElement('button', 'product-gallery-nav prev', '‹');
  const next = makeElement('button', 'product-gallery-nav next', '›');
  prev.type = next.type = 'button';
  prev.setAttribute('aria-label', 'تصویر قبلی');
  next.setAttribute('aria-label', 'تصویر بعدی');

  const render = () => {
    photo.src = galleryUrls[activeIndex];
    caption.textContent = (item.product_type || item.item_type || 'تصاویر محصول') + ' · ' + (activeIndex + 1) + ' از ' + galleryUrls.length;
    thumbs.querySelectorAll('.product-gallery-thumb').forEach((button, index) => {
      button.classList.toggle('active', index === activeIndex);
      button.setAttribute('aria-pressed', index === activeIndex ? 'true' : 'false');
    });
    if (galleryUrls.length > 1) {
      prev.style.display = next.style.display = 'grid';
    } else {
      prev.style.display = next.style.display = 'none';
    }
  };
  const move = direction => {
    activeIndex = (activeIndex + direction + galleryUrls.length) % galleryUrls.length;
    render();
  };
  const cleanup = () => {
    document.removeEventListener('keydown', onKeydown);
    document.body.style.overflow = previousOverflow;
    modal.remove();
  };
  const onKeydown = event => {
    if (event.key === 'Escape') cleanup();
    if (event.key === 'ArrowLeft') move(-1);
    if (event.key === 'ArrowRight') move(1);
  };

  close.addEventListener('click', cleanup);
  prev.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  modal.addEventListener('click', event => { if (event.target === modal) cleanup(); });
  galleryUrls.forEach((url, index) => {
    const thumb = makeElement('button', 'product-gallery-thumb' + (index === activeIndex ? ' active' : ''));
    thumb.type = 'button';
    thumb.setAttribute('aria-label', 'نمایش تصویر ' + (index + 1));
    thumb.setAttribute('aria-pressed', index === activeIndex ? 'true' : 'false');
    const image = document.createElement('img');
    image.src = url;
    image.alt = '';
    image.loading = 'lazy';
    thumb.appendChild(image);
    thumb.addEventListener('click', () => { activeIndex = index; render(); });
    thumbs.appendChild(thumb);
  });
  stage.append(photo, prev, next);
  dialog.append(close, stage);
  if (galleryUrls.length > 1) dialog.appendChild(thumbs);
  dialog.appendChild(caption);
  modal.appendChild(dialog);
  document.body.appendChild(modal);
  document.body.style.overflow = 'hidden';
  document.addEventListener('keydown', onKeydown);
  render();
  close.focus();
}

function openListingDetails(item, galleryUrls = []) {
  if (!item) return;
  const previousOverflow = document.body.style.overflow;
  let activeIndex = 0;
  const modal = makeElement('div','product-detail-modal');
  modal.setAttribute('role','dialog');
  modal.setAttribute('aria-modal','true');
  modal.setAttribute('aria-label','جزئیات محصول');
  const dialog = makeElement('div','product-detail-dialog');
  const close = makeElement('button','product-detail-close','×');
  close.type = 'button';
  close.setAttribute('aria-label','بستن جزئیات محصول');
  const media = makeElement('div','product-detail-media');
  const mainPhoto = document.createElement('img');
  mainPhoto.className = 'product-detail-main-photo';
  mainPhoto.alt = (item.product_type || item.item_type || 'محصول طلا') + '، تصویر محصول';
  const thumbs = makeElement('div','product-detail-thumbs');
  const content = makeElement('div','product-detail-content');
  const type = item.product_type || item.item_type || 'محصول طلا';
  const heading = makeElement('div','product-detail-kicker','جزئیات آگهی زرین ماه');
  const title = makeElement('h2','',type);
  const isSold = String(item.status || '').toLowerCase() === 'sold';
  const status = makeElement('span','product-detail-status' + (isSold ? ' sold' : ''),isSold ? 'فروخته شد' : 'آماده فروش');
  const price = makeElement('div','product-detail-price',item.price || 'قیمت اعلام نشده');
  const facts = makeElement('div','product-detail-facts');
  const addFact = (label,value) => {
    if (value === undefined || value === null || String(value).trim() === '' || String(value).trim() === 'ثبت نشده') return;
    const fact = makeElement('div','product-detail-fact');
    fact.append(makeElement('small','',label),makeElement('strong','',value));
    facts.appendChild(fact);
  };
  addFact('وزن',item.weight ? String(item.weight) + ' ' + (item.weight_unit || 'گرم') : '');
  addFact('عیار',item.purity || item.karat || '');
  addFact('روش قیمت‌گذاری',({fixed:'قیمت ثابت',percent:'درصد نسبت به تابلو',amount:'مبلغ اضافه/کسر'})[item.pricing_method] || '');
  addFact('مقدار قیمت‌گذاری',item.pricing_value ? String(item.pricing_value) : '');
  addFact('استان',item.province || '');
  addFact('شهر',item.city || '');
  const description = makeElement('p','product-detail-description',item.description || 'توضیحات بیشتری برای این محصول ثبت نشده است.');
  const renderPhoto = () => {
    if (galleryUrls.length) mainPhoto.src = galleryUrls[activeIndex];
    else mainPhoto.removeAttribute('src');
    thumbs.querySelectorAll('.product-detail-thumb').forEach((button,index) => button.classList.toggle('active',index === activeIndex));
  };
  galleryUrls.forEach((url,index) => {
    const thumb = makeElement('button','product-detail-thumb' + (index === 0 ? ' active' : ''));
    thumb.type = 'button';
    thumb.setAttribute('aria-label','نمایش تصویر ' + (index + 1));
    const image = document.createElement('img');
    image.src = url; image.alt = ''; image.loading = 'lazy';
    thumb.appendChild(image);
    thumb.addEventListener('click',() => { activeIndex = index; renderPhoto(); });
    thumbs.appendChild(thumb);
  });
  mainPhoto.addEventListener('click',() => { if (galleryUrls.length) openListingGallery(item,galleryUrls,activeIndex); });
  if (!galleryUrls.length) {
    mainPhoto.alt = 'تصویری برای این آگهی ثبت نشده است';
    mainPhoto.style.display = 'none';
    media.appendChild(makeElement('div','empty-products','تصویری برای این آگهی ثبت نشده است.'));
  } else {
    media.append(mainPhoto);
    if (galleryUrls.length > 1) media.append(thumbs);
  }
  content.append(heading,title,status,price,facts,description);
  if (!isSold) {
    const purchase = makeElement('button','purchase-action','🛒 ثبت درخواست خرید');
    purchase.type = 'button';
    purchase.addEventListener('click',() => { cleanup(); openPurchase(item); });
    content.appendChild(purchase);
  }
  const cleanup = () => {
    document.removeEventListener('keydown',onKeydown);
    document.body.style.overflow = previousOverflow;
    modal.remove();
  };
  const onKeydown = event => { if (event.key === 'Escape') cleanup(); };
  close.addEventListener('click',cleanup);
  modal.addEventListener('click',event => { if (event.target === modal) cleanup(); });
  dialog.append(close,media,content);
  modal.appendChild(dialog);
  document.body.appendChild(modal);
  document.body.style.overflow = 'hidden';
  document.addEventListener('keydown',onKeydown);
  renderPhoto();
  close.focus();
}

function trimProductImageWhitespace(image) {
  if (!image || image.dataset.trimAttempted === '1' || !image.naturalWidth || !image.naturalHeight) return;
  image.dataset.trimAttempted = '1';
  try {
    const width = image.naturalWidth, height = image.naturalHeight;
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently:true });
    if (!context) return;
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, width, height).data;
    const rowCounts = new Uint32Array(height), colCounts = new Uint32Array(width);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const p = (y * width + x) * 4;
        const red = pixels[p], green = pixels[p + 1], blue = pixels[p + 2];
        const active = red < 242 || green < 240 || blue < 235 ||
          Math.max(red, green, blue) - Math.min(red, green, blue) > 16;
        if (active) { rowCounts[y]++; colCounts[x]++; }
      }
    }
    const rowThreshold = Math.max(1, Math.floor(width * 0.0015));
    const colThreshold = Math.max(1, Math.floor(height * 0.0015));
    let top = 0, bottom = height - 1, left = 0, right = width - 1;
    while (top < height && rowCounts[top] < rowThreshold) top++;
    while (bottom > top && rowCounts[bottom] < rowThreshold) bottom--;
    while (left < width && colCounts[left] < colThreshold) left++;
    while (right > left && colCounts[right] < colThreshold) right--;
    if (top >= bottom || left >= right) return;
    const padX = Math.max(3, Math.round((right - left + 1) * 0.025));
    const padY = Math.max(3, Math.round((bottom - top + 1) * 0.025));
    left = Math.max(0, left - padX); right = Math.min(width - 1, right + padX);
    top = Math.max(0, top - padY); bottom = Math.min(height - 1, bottom + padY);
    const cropWidth = right - left + 1, cropHeight = bottom - top + 1;
    if (cropWidth * cropHeight > width * height * 0.96) return;
    const trimmed = document.createElement('canvas');
    trimmed.width = cropWidth; trimmed.height = cropHeight;
    const trimmedContext = trimmed.getContext('2d');
    trimmedContext.drawImage(canvas, left, top, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight);
    image.src = trimmed.toDataURL('image/png');
  } catch (error) {
    console.info('Product photo whitespace trim skipped:', error.message);
  }
}

function createListingCard(item) {
  const article = makeElement('article', 'product');
  const visual = makeElement('div', 'product-visual');
  const heroFrame = makeElement('div', 'product-hero-frame');
  const heroPhoto = document.createElement('img');
  heroPhoto.className = 'product-hero-photo';
  heroPhoto.alt = 'تصویر محصول طلا';
  heroPhoto.loading = 'lazy';
  heroPhoto.decoding = 'async';

  const fallbackImage = 'https://placehold.co/600x600/15130f/c7a24b?text=ZarinMah+Gold';
  const imageUrl = String(item.photo_url || item.image_url || '').trim();
  const secondImageUrl = String(item.photo_url_2 || item.image_url_2 || '').trim();
  const galleryUrls = [imageUrl, secondImageUrl].filter((url, index, all) =>
    /^https:\/\//i.test(url) && all.indexOf(url) === index
  );
  let activeGalleryIndex = 0;
  const setHeroPhoto = index => {
    activeGalleryIndex = index;
    heroPhoto.onload = () => {
      if (!heroPhoto.src.startsWith('data:')) trimProductImageWhitespace(heroPhoto);
    };
    heroPhoto.onerror = () => {
      heroPhoto.onload = null;
      if (heroPhoto.crossOrigin && !heroPhoto.dataset.corsRetried) {
        heroPhoto.dataset.corsRetried = '1';
        heroPhoto.crossOrigin = '';
        heroPhoto.src = galleryUrls[index] || fallbackImage;
      } else {
        heroPhoto.onerror = null;
        heroPhoto.src = fallbackImage;
      }
    };
    heroPhoto.dataset.trimAttempted = '0';
    heroPhoto.crossOrigin = 'anonymous';
    heroPhoto.src = galleryUrls[index] || fallbackImage;
    heroPhoto.alt = (item.product_type || item.item_type || 'محصول طلا') + '، تصویر ' + (index + 1);
    const count = visual.querySelector('.product-gallery-count');
    if (count) count.textContent = (index + 1) + ' / ' + galleryUrls.length;
  };
  heroPhoto.addEventListener('click', () => {
    if (galleryUrls.length) openListingGallery(item, galleryUrls, activeGalleryIndex);
  });
  heroFrame.appendChild(heroPhoto);

  if (galleryUrls.length > 1) {
    const prev = makeElement('button', 'product-gallery-arrow prev', '‹');
    const next = makeElement('button', 'product-gallery-arrow next', '›');
    prev.type = next.type = 'button';
    prev.setAttribute('aria-label', 'تصویر قبلی محصول');
    next.setAttribute('aria-label', 'تصویر بعدی محصول');
    prev.addEventListener('click', event => { event.stopPropagation(); setHeroPhoto((activeGalleryIndex - 1 + galleryUrls.length) % galleryUrls.length); });
    next.addEventListener('click', event => { event.stopPropagation(); setHeroPhoto((activeGalleryIndex + 1) % galleryUrls.length); });
    const count = makeElement('span', 'product-gallery-count', '1 / ' + galleryUrls.length);
    heroFrame.append(prev, next, count);
  }
  visual.appendChild(heroFrame);
  setHeroPhoto(0);

  const info = makeElement('div', 'product-info');
  if (isListingInPreferredCity(item)) {
    info.appendChild(makeElement('span', 'product-local-badge', 'آگهی همین شهر'));
  }
  const title = makeElement('h3', '', item.product_type || item.item_type || 'محصول طلا');
  const details = [];
  if (item.weight) details.push(`وزن: ${item.weight} ${item.weight_unit || 'گرم'}`);
  if (item.karat) details.push(item.karat);
  if (item.province && item.province !== 'ثبت نشده') details.push(item.province);
  if (item.city && item.city !== 'ثبت نشده') details.push(item.city);
  const meta = makeElement('div', 'product-meta', details.join(' · ') || 'مشخصات تکمیلی ثبت نشده');
  const description = makeElement('p', 'product-description', item.description || 'توضیحی ثبت نشده است.');
  const price = makeElement('div', 'product-price', item.price || 'قیمت اعلام نشده');
  const isSold = String(item.status || '').toLowerCase() === 'sold';
  const status = makeElement('span', isSold ? 'product-status sold' : 'product-status', isSold ? 'فروخته شد' : 'آماده فروش');
  info.append(title, meta, description, price, status);
  const detailsButton = makeElement('button','product-details-action','مشاهده جزئیات محصول');
  detailsButton.type = 'button';
  detailsButton.addEventListener('click',() => openListingDetails(item,galleryUrls));
  info.appendChild(detailsButton);
  if (!isSold) {
    const purchaseButton = makeElement('button', 'purchase-action', '🛒 ثبت درخواست خرید');
    purchaseButton.type = 'button';
    purchaseButton.addEventListener('click', () => openPurchase(item));
    info.appendChild(purchaseButton);
  }
  article.append(visual, info);
  return article;
}

async function loadListings() {
  if (listingsLoading) return;
  listingsLoading = true;
  try {
    const response = await fetch('/api/listings-native', {
      method: 'GET',
      cache: 'no-store',
      headers: { 'Accept': 'application/json' }
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.ok || !Array.isArray(result.listings)) {
      throw new Error(result.error || 'دریافت آگهی‌ها ناموفق بود.');
    }
    liveListings = result.listings.filter(item =>
      ['published', 'sold'].includes(String(item.status || '').toLowerCase()) && !item.deleted_at
    );
    syncStoreCitySelector();
    renderProducts(currentFilter);
  } catch (error) {
    console.error('Public listings error:', error);
    if (!liveListings.length) {
      const grid = document.getElementById('productsGrid');
      if (grid) grid.replaceChildren(makeElement('div', 'empty-products', 'دریافت آگهی‌ها با مشکل روبه‌رو شد؛ لطفاً کمی بعد دوباره تلاش کنید.'));
    }
  } finally {
    listingsLoading = false;
  }
}

function getPreferredStoreLocationKey() {
  if (storeCityOverride !== undefined) return storeCityOverride;
  // A signed-in member always defaults to their saved profile city, never a guest's old choice.
  if (currentAuthSession) {
    return currentUserProfile?.province && currentUserProfile?.city
      ? currentUserProfile.province + '|' + currentUserProfile.city
      : '';
  }
  // Guests always start with the full public catalog; only an explicit current-page choice filters it.
  return '';
}
function isListingInPreferredCity(item, locationKey = getPreferredStoreLocationKey()) {
  if (!locationKey) return false;
  const [province, city] = locationKey.split('|');
  const normalize = value => String(value || '').normalize('NFKC')
    .replace(/[ي]/g, 'ی').replace(/[ك]/g, 'ک')
    .replace(/[\\u200c\\u200e\\u200f\\u0640]/g, '')
    .replace(/\s+/g, ' ').trim();
  return Boolean(province && city &&
    normalize(item.province) === normalize(province) &&
    normalize(item.city) === normalize(city));
}
function syncStoreCitySelector() {
  const provinceSelect=document.getElementById('storeProvinceSelect'), citySelect=document.getElementById('storeCitySelect'), hint=document.getElementById('storeCityHint'), myCityButton=document.getElementById('storeMyCityButton');
  if(!provinceSelect||!citySelect)return;
  if(provinceSelect.options.length<=1)Object.keys(majorCitiesByProvince).forEach(province=>{const o=document.createElement('option');o.value=province;o.textContent=province;provinceSelect.appendChild(o);});
  const key=getPreferredStoreLocationKey(), [keyProvince='',city='']=key?key.split('|'):[];
  const province=keyProvince||storeProvinceDraft;
  provinceSelect.value=province;citySelect.replaceChildren();
  const placeholder=document.createElement('option');placeholder.value='';placeholder.textContent=province?'انتخاب شهر':'ابتدا استان را انتخاب کنید';citySelect.appendChild(placeholder);
  const cities=majorCitiesByProvince[province]||[];cities.forEach(name=>{const o=document.createElement('option');o.value=name;o.textContent=name;citySelect.appendChild(o);});
  citySelect.disabled=!cities.length;citySelect.value=cities.includes(city)?city:'';
  const profileKey=currentUserProfile?.province&&currentUserProfile?.city?currentUserProfile.province+'|'+currentUserProfile.city:'';
  if(myCityButton)myCityButton.hidden=!profileKey||(key===profileKey&&!storeProvinceDraft);
  if(hint)hint.textContent=key?'فقط آگهی‌های '+city+'، '+province+' نمایش داده می‌شوند.':province?'استان '+province+' انتخاب شد؛ حالا شهر را انتخاب کنید.':'برای دیدن آگهی‌ها، ابتدا استان و سپس شهر را انتخاب کنید.';
}
function saveStoreLocationPreference(key) { try { if(key)localStorage.setItem('zarinmah_store_location',key);else localStorage.removeItem('zarinmah_store_location'); } catch (_) {} }
const storeProvinceSelect=document.getElementById('storeProvinceSelect'), storeCitySelect=document.getElementById('storeCitySelect');
if(storeProvinceSelect)storeProvinceSelect.addEventListener('change',()=>{storeProvinceDraft=storeProvinceSelect.value||'';storeCityOverride='';saveStoreLocationPreference('');syncStoreCitySelector();renderProducts(currentFilter);});
if(storeCitySelect)storeCitySelect.addEventListener('change',()=>{const province=storeProvinceSelect?.value||'';storeProvinceDraft=province;storeCityOverride=province&&storeCitySelect.value?province+'|'+storeCitySelect.value:'';saveStoreLocationPreference(storeCityOverride);syncStoreCitySelector();renderProducts(currentFilter);});
const storeMyCityButton=document.getElementById('storeMyCityButton');
if(storeMyCityButton)storeMyCityButton.addEventListener('click',()=>{storeCityOverride=undefined;storeProvinceDraft='';saveStoreLocationPreference('');syncStoreCitySelector();renderProducts(currentFilter);});
syncStoreCitySelector();

function renderProducts(filter = currentFilter) {
  currentFilter=filter;
  const grid=document.getElementById('productsGrid');grid.replaceChildren();
  const preferredLocation=getPreferredStoreLocationKey();
  const [preferredProvince='',preferredCity='']=preferredLocation?preferredLocation.split('|'):[];
  const categoryListings=liveListings.filter(item=>filter==='all'||getListingType(item)===filter);
  // Guests see the complete public catalog; authenticated users default to their profile city.
  const filtered=preferredLocation?categoryListings.filter(item=>isListingInPreferredCity(item,preferredLocation)):categoryListings;
  if(!filtered.length){
    const message=preferredLocation
      ? (categoryListings.length?'در '+preferredCity+'، '+preferredProvince+' آگهی تأییدشده‌ای در این دسته‌بندی وجود ندارد.':'هنوز آگهی تأییدشده‌ای در '+preferredCity+'، '+preferredProvince+' ثبت نشده است.')
      : 'هنوز آگهی تأییدشده‌ای برای نمایش وجود ندارد.';
    grid.appendChild(makeElement('div','empty-products',message));return;
  }
  filtered.forEach(item=>grid.appendChild(createListingCard(item)));
}

const provinceSelect = document.getElementById('province');
const citySelect = document.getElementById('city');

provinceSelect.addEventListener('change', () => {
  const cities = majorCitiesByProvince[provinceSelect.value] || [];
  citySelect.replaceChildren();

  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = cities.length
    ? 'انتخاب شهر'
    : 'برای این استان شهری تعریف نشده است';
  citySelect.appendChild(placeholder);

  cities.forEach(city => {
    const option = document.createElement('option');
    option.value = city;
    option.textContent = city;
    citySelect.appendChild(option);
  });

  citySelect.disabled = cities.length === 0;
});

const profileProvinceSelect = document.getElementById('profileProvince');
const profileCitySelect = document.getElementById('profileCity');
profileProvinceSelect.innerHTML = provinceSelect.innerHTML;

function populateProfileCities(selectedCity = '') {
  const cities = majorCitiesByProvince[profileProvinceSelect.value] || [];
  profileCitySelect.replaceChildren();
  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = cities.length ? 'انتخاب شهر' : 'ابتدا استان را انتخاب کنید';
  profileCitySelect.appendChild(placeholder);
  cities.forEach(city => {
    const option = document.createElement('option');
    option.value = city;
    option.textContent = city;
    profileCitySelect.appendChild(option);
  });
  profileCitySelect.disabled = cities.length === 0;
  profileCitySelect.value = cities.includes(selectedCity) ? selectedCity : '';
}

profileProvinceSelect.addEventListener('change', () => populateProfileCities());

function setProfileLocation(province = '', city = '') {
  profileProvinceSelect.value = province || '';
  populateProfileCities(city || '');
}

function setSubfield(id, show) {
  const field = document.getElementById(id);
  field.classList.toggle('show', show);

  field.querySelectorAll('input,select,textarea').forEach(input => {
    input.required = show;
    if (!show) input.value = '';
  });
}

const itemSelect = document.getElementById('sellerItem');
const pricingSelect = document.getElementById('pricingMethod');

function updateItemFields() {
  const type = itemSelect.value;
  setSubfield('jewelryTypeField', type === 'jewelry');
  setSubfield('coinTypeField', type === 'coin');
  setSubfield('parsianWeightField', type === 'parsian');
}

function updatePricingFields() {
  const method = pricingSelect.value;
  setSubfield('fixedPriceField', method === 'fixed');
  setSubfield('percentField', method === 'percent');
  setSubfield('amountField', method === 'amount');
}

itemSelect.addEventListener('change', updateItemFields);
pricingSelect.addEventListener('change', updatePricingFields);

const photoInputs = [
  document.getElementById('sellerPhoto'),
  document.getElementById('sellerPhoto2')
];
const photoPreviews = [
  document.getElementById('photoPreview1'),
  document.getElementById('photoPreview2')
];
const photoRemoveButtons = [
  document.getElementById('removePhoto1'),
  document.getElementById('removePhoto2')
];
const photoStatuses = [
  document.getElementById('photoStatus1'),
  document.getElementById('photoStatus2')
];
const invoiceInput = document.getElementById('sellerInvoice');
const invoiceStatus = document.getElementById('invoiceStatus');
const MAX_INVOICE_SIZE = 1.5 * 1024 * 1024;

async function compressInvoiceImage(file) {
  if (typeof createImageBitmap !== 'function') {
    throw new Error('مرورگر شما فشرده‌سازی فاکتور تصویری را پشتیبانی نمی‌کند؛ لطفاً مرورگر را به‌روز کنید.');
  }
  const bitmap = await createImageBitmap(file);
  try {
    const maxDimension = 2400;
    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('آماده‌سازی فاکتور تصویری ناموفق بود.');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    for (const mime of ['image/jpeg']) {
      for (const quality of [0.88, 0.82, 0.76, 0.70, 0.64, 0.58, 0.52, 0.46]) {
        const blob = await new Promise(resolve => canvas.toBlob(resolve, mime, quality));
        if (blob && blob.type === 'image/jpeg' && blob.size <= MAX_INVOICE_SIZE) {
          const extension = 'jpg';
          const baseName = (file.name.includes('.') ? file.name.slice(0, file.name.lastIndexOf('.')) : file.name) || 'invoice';
          return new File([blob], baseName + '-compressed.' + extension, {
            type: blob.type,
            lastModified: Date.now()
          });
        }
      }
    }
    throw new Error('حجم فاکتور تصویری پس از فشرده‌سازی هنوز بیشتر از ۱٫۵ مگابایت است. لطفاً تصویر واضح‌تر یا کم‌حجم‌تری انتخاب کنید.');
  } finally {
    bitmap.close?.();
  }
}

invoiceInput.addEventListener('change', async () => {
  const selectedFile = invoiceInput.files[0];
  if (!selectedFile) {
    invoiceStatus.textContent = 'هنوز فاکتوری انتخاب نشده است.';
    return;
  }

  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
  if (!allowedTypes.includes(selectedFile.type)) {
    invoiceInput.value = '';
    invoiceStatus.textContent = 'فرمت فاکتور مجاز نیست.';
    showToast('فاکتور باید JPG، PNG، WEBP یا PDF باشد.');
    return;
  }

  if (selectedFile.type === 'application/pdf') {
    if (selectedFile.size > MAX_INVOICE_SIZE) {
      invoiceInput.value = '';
      invoiceStatus.textContent = 'حجم PDF بیشتر از ۱٫۵ مگابایت است.';
      showToast('فایل PDF فشرده نمی‌شود؛ لطفاً PDF با حجم حداکثر ۱٫۵ مگابایت انتخاب کنید.');
      return;
    }
    invoiceStatus.textContent = 'PDF بدون تغییر آماده ارسال است · حجم: ' + formatPhotoBytes(selectedFile.size);
    return;
  }

  if (selectedFile.size > 20 * 1024 * 1024) {
    invoiceInput.value = '';
    invoiceStatus.textContent = 'حجم تصویر اولیه بیش از حد مجاز است.';
    showToast('حجم تصویر اولیه فاکتور نباید بیشتر از ۲۰ مگابایت باشد.');
    return;
  }

  invoiceStatus.textContent = 'در حال فشرده‌سازی فاکتور تصویری…';
  try {
    const compressedFile = await compressInvoiceImage(selectedFile);
    const transfer = new DataTransfer();
    transfer.items.add(compressedFile);
    invoiceInput.files = transfer.files;
    const saved = Math.max(0, selectedFile.size - compressedFile.size);
    const percent = selectedFile.size ? Math.max(0, Math.round(saved / selectedFile.size * 100)) : 0;
    invoiceStatus.textContent =
      'حجم اولیه: ' + formatPhotoBytes(selectedFile.size) +
      ' ← حجم نهایی: ' + formatPhotoBytes(compressedFile.size) +
      ' · کاهش حجم: ' + percent.toLocaleString('fa-IR') + '٪';
    showToast('فاکتور تصویری فشرده و آماده ارسال شد.');
  } catch (error) {
    invoiceInput.value = '';
    invoiceStatus.textContent = 'فشرده‌سازی فاکتور انجام نشد؛ فایل دیگری انتخاب کنید.';
    showToast(error.message || 'فشرده‌سازی فاکتور ناموفق بود.');
  }
});

let activePhotoIndex = 0;
let sourcePhotoBitmap = null;
let photoRotation = 0;
let originalPhotoSize = 0;
const photoPreviewUrls = [null, null];
const cropCanvas = document.getElementById('photoCropCanvas');
const cropContext = cropCanvas.getContext('2d');
const photoEditor = document.getElementById('photoEditor');
const zoomControl = document.getElementById('photoZoom');
const horizontalControl = document.getElementById('photoHorizontal');
const verticalControl = document.getElementById('photoVertical');
const zoomValue = document.getElementById('photoZoomValue');
const rotatePhotoButton = document.getElementById('rotatePhoto');
const replacePhotoButton = document.getElementById('replacePhoto');
const savePhotoEditButton = document.getElementById('savePhotoEdit');
const photoEditorTitle = document.getElementById('photoEditorTitle');

function formatPhotoBytes(bytes) {
  return bytes >= 1024 * 1024
    ? (bytes / (1024 * 1024)).toLocaleString('fa-IR', {maximumFractionDigits:2}) + ' مگابایت'
    : Math.max(1, Math.round(bytes / 1024)).toLocaleString('fa-IR') + ' کیلوبایت';
}

function updatePhotoStatus(index, originalSize, finalSize) {
  if (!finalSize) {
    photoStatuses[index].textContent = 'عکس هنوز ویرایش و فشرده نشده است.';
    return;
  }
  const saved = Math.max(0, originalSize - finalSize);
  const percent = originalSize ? Math.max(0, Math.round(saved / originalSize * 100)) : 0;
  photoStatuses[index].textContent =
    'حجم اولیه: ' + formatPhotoBytes(originalSize) +
    ' ← حجم نهایی: ' + formatPhotoBytes(finalSize) +
    ' · کاهش حجم: ' + percent.toLocaleString('fa-IR') + '٪';
}

function clearSelectedPhoto(index, notify = true) {
  if (index === activePhotoIndex && sourcePhotoBitmap) sourcePhotoBitmap.close?.();
  if (index === activePhotoIndex) {
    sourcePhotoBitmap = null;
    photoEditor.classList.remove('show');
  }
  photoInputs[index].value = '';
  if (photoPreviewUrls[index]) {
    URL.revokeObjectURL(photoPreviewUrls[index]);
    photoPreviewUrls[index] = null;
  }
  photoPreviews[index].removeAttribute('src');
  photoPreviews[index].classList.remove('show');
  photoRemoveButtons[index].style.display = 'none';
  photoStatuses[index].textContent = 'هنوز عکسی انتخاب نشده است.';
  if (notify) showToast('عکس انتخاب‌شده حذف شد.');
}

photoRemoveButtons.forEach((button, index) => {
  button.addEventListener('click', () => clearSelectedPhoto(index));
});

function renderPhotoCrop() {
  if (!sourcePhotoBitmap || !cropContext) return;
  const width = cropCanvas.width;
  const height = cropCanvas.height;
  const rotated = Math.abs(photoRotation % 180) === 90;
  const orientedWidth = rotated ? sourcePhotoBitmap.height : sourcePhotoBitmap.width;
  const orientedHeight = rotated ? sourcePhotoBitmap.width : sourcePhotoBitmap.height;
  const zoom = Number(zoomControl.value);
  const scale = Math.max(width / orientedWidth, height / orientedHeight) * zoom;
  const overflowX = Math.max(0, (orientedWidth * scale - width) / 2);
  const overflowY = Math.max(0, (orientedHeight * scale - height) / 2);
  const dx = Number(horizontalControl.value) / 100 * overflowX;
  const dy = Number(verticalControl.value) / 100 * overflowY;
  cropContext.clearRect(0, 0, width, height);
  cropContext.fillStyle = '#ffffff';
  cropContext.fillRect(0, 0, width, height);
  cropContext.save();
  cropContext.translate(width / 2 + dx, height / 2 + dy);
  cropContext.rotate(photoRotation * Math.PI / 180);
  cropContext.drawImage(sourcePhotoBitmap,
    -sourcePhotoBitmap.width * scale / 2,
    -sourcePhotoBitmap.height * scale / 2,
    sourcePhotoBitmap.width * scale,
    sourcePhotoBitmap.height * scale);
  cropContext.restore();
  zoomValue.textContent = zoom.toLocaleString('fa-IR', {maximumFractionDigits:2}) + '×';
}

function resetPhotoCrop() {
  zoomControl.value = '1';
  horizontalControl.value = '0';
  verticalControl.value = '0';
  photoRotation = 0;
  renderPhotoCrop();
}

async function compressCropCanvas(canvas) {
  for (const mime of ['image/jpeg']) {
    for (const quality of [0.86, 0.78, 0.70, 0.62, 0.54, 0.46]) {
      const blob = await new Promise(resolve => canvas.toBlob(resolve, mime, quality));
      if (blob && blob.type === 'image/jpeg' && blob.size <= 500 * 1024) {
        const extension = 'jpg';
        return new File([blob], 'listing-photo-' + (activePhotoIndex + 1) + '.' + extension, {type:blob.type,lastModified:Date.now()});
      }
    }
  }
  throw new Error('حجم عکس پس از تنظیم و فشرده‌سازی هنوز بیشتر از ۵۰۰ کیلوبایت است؛ کادر را کمی کوچک‌تر یا عکس دیگری انتخاب کنید.');
}

photoInputs.forEach((input, index) => {
  input.addEventListener('change', async () => {
    const file = input.files[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      input.value = '';
      showToast('فرمت عکس باید JPG، PNG یا WEBP باشد.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      input.value = '';
      showToast('حجم عکس اولیه نباید بیشتر از ۱۰ مگابایت باشد.');
      return;
    }
    if (sourcePhotoBitmap) sourcePhotoBitmap.close?.();
    sourcePhotoBitmap = null;
    activePhotoIndex = index;
    originalPhotoSize = file.size;
    photoEditorTitle.textContent = 'ویرایش عکس ' + (index + 1).toLocaleString('fa-IR');
    try {
      if (typeof createImageBitmap !== 'function') throw new Error('مرورگر شما ویرایش عکس را پشتیبانی نمی‌کند؛ لطفاً مرورگر را به‌روز کنید.');
      sourcePhotoBitmap = await createImageBitmap(file);
      resetPhotoCrop();
      photoEditor.classList.add('show');
      photoRemoveButtons[index].style.display = 'inline-block';
      photoStatuses[index].textContent = 'عکس انتخاب شد؛ پس از ذخیره، میزان کاهش حجم نمایش داده می‌شود.';
      showToast('عکس ' + (index + 1).toLocaleString('fa-IR') + ' انتخاب شد؛ کادر را تنظیم کنید.');
    } catch (error) {
      input.value = '';
      showToast(error.message || 'باز کردن عکس ناموفق بود.');
    }
  });
});

[zoomControl, horizontalControl, verticalControl].forEach(control => {
  control.addEventListener('input', renderPhotoCrop);
});
rotatePhotoButton.addEventListener('click', () => {
  photoRotation = (photoRotation + 90) % 360;
  horizontalControl.value = '0';
  verticalControl.value = '0';
  renderPhotoCrop();
});
replacePhotoButton.addEventListener('click', () => photoInputs[activePhotoIndex].click());
savePhotoEditButton.addEventListener('click', async () => {
  if (!sourcePhotoBitmap) {
    showToast('ابتدا یک عکس انتخاب کنید.');
    return;
  }
  savePhotoEditButton.disabled = true;
  showToast('در حال آماده‌سازی و فشرده‌سازی عکس…');
  try {
    renderPhotoCrop();
    const editedFile = await compressCropCanvas(cropCanvas);
    const transfer = new DataTransfer();
    transfer.items.add(editedFile);
    photoInputs[activePhotoIndex].files = transfer.files;
    if (photoPreviewUrls[activePhotoIndex]) URL.revokeObjectURL(photoPreviewUrls[activePhotoIndex]);
    photoPreviewUrls[activePhotoIndex] = URL.createObjectURL(editedFile);
    photoPreviews[activePhotoIndex].src = photoPreviewUrls[activePhotoIndex];
    photoPreviews[activePhotoIndex].classList.add('show');
    photoRemoveButtons[activePhotoIndex].style.display = 'inline-block';
    updatePhotoStatus(activePhotoIndex, originalPhotoSize, editedFile.size);
    photoEditor.classList.remove('show');
    sourcePhotoBitmap.close?.();
    sourcePhotoBitmap = null;
    showToast('عکس ویرایش و فشرده شد؛ حجم نهایی حداکثر ۵۰۰ کیلوبایت است.');
  } catch (error) {
    showToast(error.message || 'ذخیره ویرایش عکس ناموفق بود.');
  } finally {
    savePhotoEditButton.disabled = false;
  }
});

invoiceInput.addEventListener('change', () => {
  const file = invoiceInput.files[0];
  if (!file) return;

  const allowedTypes = [
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/pdf'
  ];

  const maxSize = 1.5 * 1024 * 1024;

  if (!allowedTypes.includes(file.type)) {
    invoiceInput.value = '';
    showToast('فاکتور باید عکس JPG، PNG، WEBP یا PDF باشد.');
    return;
  }

  if (file.size > maxSize) {
    invoiceInput.value = '';
    showToast('حجم فاکتور باید حداکثر ۱٫۵ مگابایت باشد.');
  }
});

document.getElementById('purchaseForm').addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity() || !selectedPurchaseListingId) return;

  const submitButton = document.getElementById('purchaseSubmit');
  const originalText = submitButton.textContent;
  submitButton.disabled = true;
  submitButton.textContent = 'در حال ثبت درخواست…';

  try {
    const { data: authData } = await supabaseClient.auth.getSession();
    const accessToken = authData?.session?.access_token;
    if (!accessToken) throw new Error("نشست ورود شما معتبر نیست؛ دوباره وارد شوید.");
    const response = await fetch(LISTINGS_API, {
      method: "POST",
      cache: "no-store",
      headers: { "Content-Type": "application/json", "Accept": "application/json", "Authorization": `Bearer ${accessToken}` },
      body: JSON.stringify({
        action: "purchase",
        listing_id: selectedPurchaseListingId,
        buyer_name: currentUserProfile?.full_name || document.getElementById("buyerName").value.trim()
      })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.ok) {
      throw new Error(result.error || 'ثبت درخواست خرید انجام نشد.');
    }

    form.style.display = 'none';
    const resultBox = document.getElementById('purchaseResult');
    resultBox.style.display = 'block';
    resultBox.querySelector('p').textContent = 'درخواست شما برای فروشنده ارسال شد. پس از پاسخ فروشنده، وضعیت را در بخش «درخواست‌های خرید» حساب کاربری ببینید.';
    showToast('درخواست برای فروشنده ارسال شد.');
  } catch (error) {
    console.error('Purchase request error:', error);
    showToast(error.message || 'ارتباط با سرور برقرار نشد.');
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = originalText;
  }
});

document.getElementById('sellerForm').addEventListener(
  'submit',
  async event => {
    event.preventDefault();

    const form = event.currentTarget;
    if (!form.reportValidity()) return;

    const photos = photoInputs.map(input => input.files[0]).filter(Boolean);
    const invoice = invoiceInput.files[0];

    if (!editingListingId && (!photos.length || !photoInputs[0].files[0] || !invoice)) {
      showToast('عکس اول محصول و فاکتور فروش الزامی هستند؛ عکس دوم اختیاری است.');
      return;
    }

    if (!document.getElementById('invoiceConfirm').checked) {
      showToast('تأیید داشتن فاکتور فروش معتبر الزامی است.');
      return;
    }

    const maxPhotoSize = 500 * 1024;
    const maxInvoiceSize = 1.5 * 1024 * 1024;

    if (photos.some(photo => photo.size > maxPhotoSize)) {
      showToast('حجم هر عکس پس از فشرده‌سازی نباید بیشتر از ۵۰۰ کیلوبایت باشد.');
      return;
    }
    if (invoice && invoice.size > maxInvoiceSize) {
      showToast('حجم فاکتور نباید بیشتر از ۱٫۵ مگابایت باشد.');
      return;
    }

    const estimatedSize = photos.reduce((total, photo) => total + photo.size, 0) + (invoice?.size || 0) + 64 * 1024;

    if (estimatedSize > 4 * 1024 * 1024) {
      showToast('حجم مجموع فایل‌ها بیشتر از حد مجاز است.');
      return;
    }

    const submitButton = form.querySelector('button[type="submit"]');
    const originalText = submitButton.textContent;

    submitButton.disabled = true;
    submitButton.textContent = editingListingId ? 'در حال ذخیره ویرایش…' : 'در حال ارسال آگهی…';

    try {
      const formData = new FormData(form);
      if (editingListingId) {
        formData.append("action", "edit_listing");
        formData.append("listing_id", String(editingListingId));
      }
      const { data: authData } = await supabaseClient.auth.getSession();
      const accessToken = authData?.session?.access_token;
      if (!accessToken) throw new Error("نشست ورود شما معتبر نیست؛ دوباره وارد شوید.");

      const response = await fetch(LISTINGS_API, {
        method: "POST",
        headers: { "Authorization": `Bearer ${accessToken}` },
        body: formData,
        cache: "no-store"
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok || !result.ok) {
        throw new Error(
          result.error || 'ثبت آگهی انجام نشد. دوباره تلاش کن.'
        );
      }

      // Preview dry-run responses validate the form but do not create a listing.
      // Keep the form visible and never display a fake listing number/success state.
      if (result.preview) {
        showToast(
          result.message ||
          'حالت آزمایشی: اطلاعات بررسی شد، اما هیچ آگهی یا فایلی ذخیره نشد.'
        );
        return;
      }

      const wasEditing = Boolean(editingListingId);
      const editedId = editingListingId;
      editingListingId = null;
      form.style.display = 'none';

      const resultBox = document.getElementById('sellerResult');
      resultBox.style.display = 'block';

      resultBox.querySelector('h3').textContent = result.payment_required
        ? "آگهی شماره " + result.id + " ثبت شد – پرداخت لازم است"
        : (wasEditing ? "ویرایش آگهی شماره " + editedId + " ثبت شد" : "آگهی شماره " + result.id + " ثبت شد");

      resultBox.querySelector('p').textContent = wasEditing
        ? (result.admin_notification_sent
            ? ('تغییرات ذخیره شد و آگهی تا تأیید دوباره مدیر از ویترین خارج است. ' +
               (result.invoice_replaced
                 ? (result.invoice_sent ? 'فاکتور جدید نیز برای مدیر ارسال شد.' : 'فاکتور جدید ذخیره شد، اما ارسال آن برای مدیر ناموفق بود.')
                 : 'فاکتور قبلی بدون تغییر حفظ شد.'))
            : 'تغییرات ذخیره شد و آگهی در انتظار بررسی مجدد است، اما پیام مدیر ارسال نشد. از ارسال دوباره فرم خودداری کنید.')
        : (result.admin_notification_sent
            ? ('آگهی ذخیره شد و برای بررسی مدیر ارسال شد. ' + (result.invoice_sent ? 'فاکتور نیز به مدیر ارسال شد.' : 'ارسال فاکتور به مدیر تأیید نشده است؛ لطفاً با پشتیبانی تماس بگیر.'))
            : 'آگهی ذخیره شده، اما ارسال پیام تأیید برای مدیر کامل نشده است. از ثبت دوباره آگهی خودداری کن.');
      if (result.payment_required) resultBox.querySelector('p').textContent = result.message || 'برای تکمیل ثبت آگهی، مبلغ را کارت‌به‌کارت و رسید را ارسال کنید.';

      if (result.payment_required && result.payment_order && result.payment_config) {
        const oldPaymentCard=resultBox.querySelector(".payment-submit-card");
        if(oldPaymentCard)oldPaymentCard.remove();
        resultBox.appendChild(createPaymentSubmissionCard(result.payment_order,result.payment_config));
        showToast("آگهی ثبت شد؛ برای ادامه، رسید پرداخت را ارسال کنید.");
      } else       showToast(wasEditing
        ? 'ویرایش آگهی ذخیره شد و برای بررسی مجدد ارسال شد.'
        : (result.admin_notification_sent ? 'آگهی برای بررسی مدیر ارسال شد.' : 'آگهی ذخیره شد، اما ارسال پیام مدیر ناموفق بود.'));
      if (wasEditing) await loadAccountPanel();

    } catch (error) {
      showToast(error.message || 'خطا در ارتباط با سرور.');

    } finally {
      submitButton.disabled = false;
      submitButton.textContent = originalText;
    }
  }
);

const marketLabels = {
  up: '▲ افزایش',
  down: '▼ کاهش',
  same: '● بدون تغییر',
  unknown: '— در انتظار اطلاعات مقایسه'
};

function formatMarketPrice(value) {
  const number = Number(value);

  if (!Number.isFinite(number) || number <= 0) {
    return 'قیمت نامشخص';
  }

  return number.toLocaleString('fa-IR') + ' تومان';
}

function renderMarket(data) {
  const cards = document.querySelectorAll('[data-market-key]');

  cards.forEach(card => {
    const key = card.dataset.marketKey;
    const value = card.querySelector('.market-value');
    const change = card.querySelector('.market-change');

    const price = data.prices && data.prices[key];
    const daily = data.dailyChanges && data.dailyChanges[key];
    const sourceName = data.assetSources?.[key] === 'navasan' ? 'نوسان' : 'TGJU';
    const assetDate = data.assetUpdatedAt?.[key] ? new Date(data.assetUpdatedAt[key]) : null;
    const assetTime = assetDate && !Number.isNaN(assetDate.getTime())
      ? new Intl.DateTimeFormat('fa-IR', { timeZone:'Asia/Tehran', timeStyle:'short' }).format(assetDate)
      : '';
    const sourceMeta = [sourceName, assetTime].filter(Boolean).join(' · ');

    value.textContent = formatMarketPrice(price);
    change.className = 'market-change';
    if (key === 'gold18') card.classList.remove('gold18-rising','gold18-falling','gold18-steady');

    if (!daily || !['up', 'down', 'same'].includes(daily.direction)) {
      change.textContent = [marketLabels.unknown, sourceMeta].filter(Boolean).join(' · ');
      change.classList.add('same');
      return;
    }
    if (key === 'gold18') {
      const directionClass = daily.direction === 'up' ? 'gold18-rising' : daily.direction === 'down' ? 'gold18-falling' : 'gold18-steady';
      card.classList.add(directionClass);
      card.setAttribute('data-market-direction', daily.direction);
    }

    const difference = Number(daily.difference);
    const percent = Number(daily.percent);

    let detail = marketLabels[daily.direction];

    if (Number.isFinite(difference) && Number.isFinite(percent)) {
      const sign = difference > 0 ? '+' : '';

      detail +=
        ` · ${sign}${difference.toLocaleString('fa-IR')} تومان` +
        ` (${sign}${percent.toLocaleString('fa-IR', {
          maximumFractionDigits: 2
        })}٪)`;
    }

    change.textContent = [detail, sourceMeta].filter(Boolean).join(' · ');
    change.classList.add(daily.direction);
  });

  const disclaimer = document.getElementById('marketDisclaimer');

  if (data.updatedAt) {
    const date = new Date(data.updatedAt);

    if (!Number.isNaN(date.getTime())) {
      const formatted = new Intl.DateTimeFormat('fa-IR', {
        timeZone: 'Asia/Tehran',
        dateStyle: 'short',
        timeStyle: 'short'
      }).format(date);

      const sourceLabel = data.source && data.source.includes('navasanchannel') ? 'منبع اصلی: نوسان' : 'منبع جایگزین: TGJU';
      disclaimer.textContent = data.stale
        ? `آخرین نرخ منتشرشده: ${formatted} به وقت تهران · ${sourceLabel} · قیمت‌ها به تومان هستند.`
        : data.marketOpen === false
          ? `آخرین قیمت ثبت‌شده: ${formatted} به وقت تهران · ${sourceLabel} · قیمت‌ها به تومان هستند.`
          : `آخرین دریافت: ${formatted} به وقت تهران · ${sourceLabel} · قیمت‌ها به تومان هستند.`;
    }
  }
}


let goldAnalysisItems = [];
let goldAnalysisIndex = 0;
let goldAnalysisPaused = false;
let goldAnalysisTimer = null;

function goldAnalysisDate(item) {
  const stamp = item?.collected_at ? new Date(item.collected_at) : null;
  return stamp && !Number.isNaN(stamp.getTime())
    ? new Intl.DateTimeFormat('fa-IR', { timeZone:'Asia/Tehran', dateStyle:'medium', timeStyle:'short' }).format(stamp)
    : 'زمان انتشار نامشخص';
}

function openGoldAnalysisDetails(index) {
  const item = goldAnalysisItems[index];
  const dialog = document.getElementById('goldAnalysisDialog');
  const title = document.getElementById('goldAnalysisDialogTitle');
  const body = document.getElementById('goldAnalysisDialogBody');
  const source = document.getElementById('goldAnalysisDialogSource');
  if (!item || !dialog || !title || !body || !source) return;
  title.textContent = String(item.title || 'تحلیل بازار طلا');
  const meta = document.createElement('span');
  meta.className = 'gold-analysis-dialog-meta';
  meta.textContent = String(item.analyst || item.source || 'تحلیل‌گر بازار') + ' · ' + goldAnalysisDate(item);
  body.replaceChildren(meta, document.createTextNode(String(item.full_text || item.summary || 'متن کامل این تحلیل موجود نیست.').trim()));
  source.href = 'https://github.com/Booknight20/zarinmah-gold-bot/blob/main/analyst_ready.json';
  if (!dialog.open) dialog.showModal();
}

function renderGoldAnalysis(index, animate = true) {
  const card = document.getElementById('goldAnalysisCard');
  if (!card) return;
  if (!goldAnalysisItems.length) {
    card.innerHTML = '<span class="gold-analysis-label">تحلیل‌های منتخب تحلیلگران</span><p class="gold-analysis-empty">هنوز تحلیل مستدل و مشخصی درباره بازار طلا منتشر نشده است. پس از انتشار تحلیل معتبر، این بخش به‌روزرسانی می‌شود.</p>';
    return;
  }
  goldAnalysisIndex = (index + goldAnalysisItems.length) % goldAnalysisItems.length;
  const item = goldAnalysisItems[goldAnalysisIndex];
  const title = document.createElement('h3');
  title.className = 'gold-analysis-title';
  title.textContent = String(item.title || 'تحلیل بازار طلا');
  const meta = document.createElement('div');
  meta.className = 'gold-analysis-meta';
  meta.textContent = String(item.analyst || item.source || 'تحلیل‌گر بازار') + ' · ' + goldAnalysisDate(item);
  const summary = document.createElement('p');
  summary.className = 'gold-analysis-summary';
  summary.textContent = String(item.summary || item.full_text || '').replace(/https?:\/\/t\.me\/\S+/g, '').trim();
  const label = document.createElement('span');
  label.className = 'gold-analysis-label';
  label.textContent = 'تحلیل‌های منتخب تحلیلگران';
  const actions = document.createElement('div');
  actions.className = 'gold-analysis-actions';
  const detail = document.createElement('button');
  detail.type = 'button';
  detail.className = 'gold-analysis-detail';
  detail.textContent = 'جزئیات تحلیل';
  detail.addEventListener('click', () => openGoldAnalysisDetails(goldAnalysisIndex));
  const controls = document.createElement('div');
  controls.className = 'gold-analysis-controls';
  const count = document.createElement('span');
  count.className = 'gold-analysis-count';
  count.textContent = (goldAnalysisIndex + 1).toLocaleString('fa-IR') + ' از ' + goldAnalysisItems.length.toLocaleString('fa-IR');
  const nav = document.createElement('div');
  nav.className = 'gold-analysis-nav';
  const previous = document.createElement('button');
  previous.type = 'button'; previous.className = 'gold-analysis-step'; previous.setAttribute('aria-label','تحلیل قبلی'); previous.textContent = '‹';
  previous.addEventListener('click', () => renderGoldAnalysis(goldAnalysisIndex - 1));
  const next = document.createElement('button');
  next.type = 'button'; next.className = 'gold-analysis-step'; next.setAttribute('aria-label','تحلیل بعدی'); next.textContent = '›';
  next.addEventListener('click', () => renderGoldAnalysis(goldAnalysisIndex + 1));
  previous.disabled = next.disabled = goldAnalysisItems.length < 2;
  nav.append(previous, next);
  controls.append(count, nav);
  actions.append(detail, controls);
  card.replaceChildren(label, title, meta, summary, actions);
  card.classList.remove('is-changing');
  if (animate) requestAnimationFrame(() => card.classList.add('is-changing'));
}

function showGoldAnalysisArchive() {
  const dialog = document.getElementById('goldAnalysisDialog');
  const title = document.getElementById('goldAnalysisDialogTitle');
  const body = document.getElementById('goldAnalysisDialogBody');
  const source = document.getElementById('goldAnalysisDialogSource');
  if (!dialog || !title || !body || !source) return;
  title.textContent = 'آرشیو تحلیل‌های بازار طلا';
  source.hidden = false;
  const list = document.createElement('div');
  list.className = 'gold-analysis-archive-list';
  if (!goldAnalysisItems.length) {
    list.textContent = 'در حال حاضر تحلیل مستدل و مرتبطی برای نمایش در آرشیو وجود ندارد.';
  } else {
    goldAnalysisItems.forEach((item,index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'gold-analysis-archive-item';
      const heading = document.createElement('span');
      heading.textContent = String(item.title || 'تحلیل بازار طلا');
      const meta = document.createElement('small');
      meta.textContent = String(item.analyst || item.source || 'تحلیل‌گر بازار') + ' · ' + goldAnalysisDate(item);
      button.append(heading,meta);
      button.addEventListener('click', () => openGoldAnalysisDetails(index));
      list.appendChild(button);
    });
  }
  body.replaceChildren(list);
  if (!dialog.open) dialog.showModal();
}

async function loadGoldMarketAnalysis() {
  const card = document.getElementById('goldAnalysisCard');
  if (!card) return;
  const sourceUrl = 'https://raw.githubusercontent.com/Booknight20/zarinmah-gold-bot/main/analyst_public.json';
  try {
    const response = await fetch(sourceUrl, { cache: 'no-store' });
    if (!response.ok) throw new Error('تحلیل‌ها در دسترس نیستند');
    const items = await response.json();
    if (!Array.isArray(items)) throw new Error('ساختار فایل تحلیل معتبر نیست');

    goldAnalysisItems = items.filter(item => {
      const groups = Array.isArray(item.market_groups) ? item.market_groups : [];
      const matches = Array.isArray(item.market_matches) ? item.market_matches : [];
      const reasons = Array.isArray(item.analysis_reasons) ? item.analysis_reasons : [];
      const analysisMatches = Array.isArray(item.analysis_matches) ? item.analysis_matches : [];
      const rawText = String(item.summary || item.full_text || '').replace(/اگر در بازارهای مالی و طلا فعال هستی[\s\S]*/i, '');
      const coreText = (String(item.title || '') + ' ' + rawText).replace(/https?:\/\/t\.me\/\S+/g, '').trim();
      const hasGold = groups.includes('gold') || matches.some(value => /طلا|سکه|اونس|gold/i.test(String(value)));
      const hasReasonedAnalysis = reasons.includes('دارای استدلال') || reasons.includes('دارای توضیح') ||
        analysisMatches.some(value => !/^قیمت$/.test(String(value)));
      const discussesGoldInBody = /طلا|سکه|اونس|انس جهانی|حباب|عیار|حمایت|مقاومت|بازار طلا|gold/i.test(coreText);
      return hasGold && hasReasonedAnalysis && discussesGoldInBody && coreText.length >= 100;
    }).sort((a,b) => {
      const score = Number(b.analysis_score || 0) - Number(a.analysis_score || 0);
      if (score) return score;
      return String(b.collected_at || '').localeCompare(String(a.collected_at || ''));
    });

    goldAnalysisIndex = 0;
    if (activeMarketInsightTab === 'analysis') renderGoldAnalysis(0, false);
    if (goldAnalysisTimer) clearInterval(goldAnalysisTimer);
    goldAnalysisTimer = setInterval(() => {
      if (activeMarketInsightTab === 'analysis' && !goldAnalysisPaused && goldAnalysisItems.length > 1 && !document.getElementById('goldAnalysisDialog')?.open) {
        renderGoldAnalysis(goldAnalysisIndex + 1);
      }
    }, 10000);
  } catch (error) {
    console.warn('Gold analysis unavailable:', error.message);
    card.innerHTML = '<span class="gold-analysis-label">تحلیل‌های منتخب تحلیلگران</span><p class="gold-analysis-empty">دریافت تحلیل‌ها موقتاً ممکن نیست؛ کمی بعد دوباره تلاش می‌کنیم.</p>';
  }
}


let marketInsightItems = { funds: [], comparison: [] };
let activeMarketInsightTab = 'analysis';

function openMarketInsightDetails(item, label) {
  const dialog = document.getElementById('goldAnalysisDialog');
  const title = document.getElementById('goldAnalysisDialogTitle');
  const body = document.getElementById('goldAnalysisDialogBody');
  const source = document.getElementById('goldAnalysisDialogSource');
  if (!dialog || !title || !body || !source || !item) return;
  title.textContent = String(item.title || label);
  const meta = document.createElement('span');
  meta.className = 'gold-analysis-dialog-meta';
  meta.textContent = String(item.analyst || item.source || 'منبع بازار') + ' · ' + goldAnalysisDate(item);
  body.replaceChildren(meta, document.createTextNode(String(item.full_text || item.summary || item.text || 'متن کامل در دسترس نیست.').trim()));
  source.hidden = true;
  if (!dialog.open) dialog.showModal();
}

function renderMarketInsightCategory(tab) {
  const card = document.getElementById('goldAnalysisCard');
  const footnote = document.getElementById('goldInsightsFootnote');
  const archive = document.getElementById('goldAnalysisMore');
  if (!card) return;
  const config = tab === 'funds'
    ? { key:'funds', label:'نبض صندوق‌ها', empty:'هنوز گزارش تازه‌ای از معاملات و جریان نقدینگی صندوق‌های طلا و نقره برای نمایش ثبت نشده است.', note:'رصد معاملات، ورود و خروج پول و وضعیت صندوق‌های طلا و نقره' }
    : { key:'comparison', label:'قدرت خرید', empty:'هنوز مقایسه تازه‌ای از قدرت خرید طلا در برابر مسکن، خودرو و سایر دارایی‌ها برای نمایش ثبت نشده است.', note:'مقایسه قدرت خرید سکه و طلا با دارایی‌ها و شاخص‌های اقتصادی' };
  const items = marketInsightItems[config.key] || [];
  if (footnote) footnote.textContent = config.note;
  if (archive) archive.hidden = true;
  if (!items.length) {
    const label = document.createElement('span');
    label.className = 'gold-analysis-label';
    label.textContent = config.label;
    const empty = document.createElement('p');
    empty.className = 'gold-analysis-empty';
    empty.textContent = config.empty;
    card.replaceChildren(label, empty);
    return;
  }
  const item = items[0];
  const label = document.createElement('span');
  label.className = 'gold-analysis-label';
  label.textContent = config.label;
  const title = document.createElement('h3');
  title.className = 'gold-analysis-title';
  title.textContent = String(item.title || config.label);
  const meta = document.createElement('div');
  meta.className = 'gold-analysis-meta';
  meta.textContent = String(item.analyst || item.source || 'منبع بازار') + ' · ' + goldAnalysisDate(item);
  const summary = document.createElement('p');
  summary.className = 'gold-analysis-summary';
  summary.textContent = String(item.summary || item.full_text || item.text || '').replace(/https?:\/\/t\.me\/\S+/g, '').trim();
  const actions = document.createElement('div');
  actions.className = 'gold-analysis-actions';
  const detail = document.createElement('button');
  detail.type = 'button';
  detail.className = 'gold-analysis-detail';
  detail.textContent = 'جزئیات';
  detail.addEventListener('click', () => openMarketInsightDetails(item, config.label));
  const count = document.createElement('span');
  count.className = 'gold-analysis-count';
  count.textContent = items.length.toLocaleString('fa-IR') + ' مطلب';
  actions.append(detail, count);
  card.replaceChildren(label, title, meta, summary, actions);
}

function switchMarketInsightTab(tab) {
  if (!['analysis','funds','comparison'].includes(tab)) return;
  activeMarketInsightTab = tab;
  document.querySelectorAll('[data-insight-tab]').forEach(button => {
    const active = button.dataset.insightTab === tab;
    button.classList.toggle('active', active);
    button.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  const footnote = document.getElementById('goldInsightsFootnote');
  const archive = document.getElementById('goldAnalysisMore');
  if (tab === 'analysis') {
    if (footnote) footnote.textContent = 'تحلیل‌های مستدل و مرتبط با بازار طلا';
    if (archive) archive.hidden = false;
    renderGoldAnalysis(goldAnalysisIndex, false);
  } else {
    renderMarketInsightCategory(tab);
  }
}

async function loadMarketInsightCategories() {
  try {
    const response = await fetch('https://raw.githubusercontent.com/Booknight20/zarinmah-gold-bot/main/market_content_ready.json', { cache:'no-store' });
    if (!response.ok) throw new Error('Market content feed unavailable');
    const data = await response.json();
    const items = Array.isArray(data) ? data : (Array.isArray(data.items) ? data.items : []);
    marketInsightItems.funds = items.filter(item => item && item.content_category === 'gold_fund_market_pulse');
    marketInsightItems.comparison = items.filter(item => item && item.content_category === 'market_comparison');
    if (activeMarketInsightTab !== 'analysis') renderMarketInsightCategory(activeMarketInsightTab);
  } catch (error) {
    console.info('Additional market insight feeds are not connected yet:', error.message);
  }
}

document.querySelectorAll('[data-insight-tab]').forEach(button => {
  button.addEventListener('click', () => switchMarketInsightTab(button.dataset.insightTab));
});

const goldAnalysisCardNode = document.getElementById('goldAnalysisCard');
if (goldAnalysisCardNode) {
  goldAnalysisCardNode.addEventListener('mouseenter', () => { goldAnalysisPaused = true; });
  goldAnalysisCardNode.addEventListener('mouseleave', () => { goldAnalysisPaused = false; });
  goldAnalysisCardNode.addEventListener('focusin', () => { goldAnalysisPaused = true; });
  goldAnalysisCardNode.addEventListener('focusout', event => {
    if (!goldAnalysisCardNode.contains(event.relatedTarget)) goldAnalysisPaused = false;
  });
}
const goldAnalysisDialog = document.getElementById('goldAnalysisDialog');
const goldAnalysisDialogClose = document.getElementById('goldAnalysisDialogClose');
if (goldAnalysisDialogClose && goldAnalysisDialog) goldAnalysisDialogClose.addEventListener('click', () => goldAnalysisDialog.close());
if (goldAnalysisDialog) goldAnalysisDialog.addEventListener('click', event => {
  if (event.target === goldAnalysisDialog) goldAnalysisDialog.close();
});
const goldAnalysisMore = document.getElementById('goldAnalysisMore');
if (goldAnalysisMore) goldAnalysisMore.addEventListener('click', showGoldAnalysisArchive);

async function loadMarketPrices() {
  const disclaimer = document.getElementById('marketDisclaimer');

  try {
    const response = await fetch(MARKET_API, {
      cache: 'no-store'
    });

    if (!response.ok) {
      throw new Error('Market API returned an error');
    }

    const data = await response.json();

    if (!data.ok || !data.prices) {
      throw new Error('Market data is unavailable');
    }

    renderMarket(data);

  } catch (error) {
    console.error('Market API error:', error);

    document.querySelectorAll('[data-market-key]').forEach(card => {
      card.querySelector('.market-value').textContent =
        'فعلاً در دسترس نیست';

      const change = card.querySelector('.market-change');
      change.textContent = 'دریافت قیمت ناموفق بود';
      change.className = 'market-change';
    });

    disclaimer.textContent =
      'دریافت قیمت بازار با مشکل روبه‌رو شد؛ کمی بعد دوباره تلاش می‌کنیم.';
  }
}

let marketNewsItems = [];

function renderMarketNewsItem() {
  const ticker = document.getElementById('marketNewsTicker');
  const track = document.getElementById('marketNewsText');
  const time = document.getElementById('marketNewsTime');
  if (!ticker || !track || !time) return;

  if (!marketNewsItems.length) {
    ticker.hidden = true;
    track.replaceChildren();
    return;
  }

  const makeGroup = (duplicate = false) => {
    const group = document.createElement('div');
    group.className = 'market-news-group';
    if (duplicate) group.setAttribute('aria-hidden', 'true');

    marketNewsItems.forEach(item => {
      const link = document.createElement('a');
      link.className = 'market-news-item';
      link.textContent = item.title;
      link.title = item.title;

      if (typeof item.link === 'string' &&
          (item.link.startsWith('https://') || item.link.startsWith('http://'))) {
        link.href = item.link;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      }

      group.appendChild(link);
    });
    return group;
  };

  track.replaceChildren(makeGroup(), makeGroup(true));
  ticker.hidden = false;
  time.textContent = 'خبرهای بازار';
  ticker.setAttribute('aria-label', 'اخبار مهم بازار؛ ' + marketNewsItems.map(item => item.title).join('، '));

  // Keep a steady reading speed while allowing the complete news sequence to loop seamlessly.
  const sequenceWidth = track.scrollWidth / 2;
  const duration = Math.max(24, sequenceWidth / 42);
  track.style.setProperty('--news-ticker-duration', duration + 's');
}
async function loadMarketNews() {
  const ticker = document.getElementById('marketNewsTicker');
  if (!ticker) return;

  try {
    const response = await fetch('/api/news', { cache: 'no-store' });
    const data = await response.json();
    if (!response.ok || !data.ok || !Array.isArray(data.items)) {
      throw new Error(data.message || 'News feed unavailable');
    }

    marketNewsItems = data.items.filter(item =>
      item && typeof item.title === 'string' && item.title.trim()
    );
    marketNewsIndex = 0;
    renderMarketNewsItem();
  } catch (error) {
    console.warn('Market news unavailable:', error.message);
    marketNewsItems = [];
    renderMarketNewsItem();
  }
}

function trackSiteVisit() {
  try {
    if (!window.crypto?.randomUUID) return;
    let visitorId = localStorage.getItem("zarinmah_analytics_visitor");
    if (!visitorId) {
      visitorId = crypto.randomUUID();
      localStorage.setItem("zarinmah_analytics_visitor", visitorId);
    }
    let sessionId = sessionStorage.getItem("zarinmah_analytics_session");
    if (!sessionId) {
      sessionId = crypto.randomUUID();
      sessionStorage.setItem("zarinmah_analytics_session", sessionId);
    }
    fetch(LISTINGS_API, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({ action: "track_site_visit", visitor_id: visitorId, session_id: sessionId, path: location.pathname }),
      keepalive: true
    }).catch(() => {});
  } catch (error) {
    // Analytics must never interrupt storefront functionality.
  }
}

trackSiteVisit();
initializeAuth();
loadListings();
loadMarketPrices();
loadMarketNews();
loadGoldMarketAnalysis();
loadMarketInsightCategories();
setInterval(loadMarketNews, 300000);

setInterval(loadListings, 60000);
setInterval(loadMarketPrices, 180000);
