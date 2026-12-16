(() => {
  if (window.__cmCustomerOtpInstalled) return;
  window.__cmCustomerOtpInstalled = true;

  const demo = window.CaptainMarineOtpDemo === true;
  const demoCode = String(window.CaptainMarineOtpDemoCode || '');
  const api = async (path, body) => {
    const response = await fetch(demo ? '/api/customer-otp-demo' : `/sb/auth/v1/${path}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || data.msg || 'Please try again.');
    return data;
  };
  const setError = (node, text) => { node.textContent = text; node.hidden = !text; };
  const makePanel = (card) => {
    const panel = document.createElement('section');
    panel.className = 'acc-auth-card acc-form cm-otp-panel';
    panel.hidden = true;
    panel.setAttribute('aria-live', 'polite');
    card.after(panel);
    return panel;
  };
  const escapeHtml = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  if (!demo) {
    const nativeFetch = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const requestUrl = new URL(typeof input === 'string' ? input : input.url, location.href);
      const bodyText = typeof init?.body === 'string' ? init.body : '';
      const isSignupResend = requestUrl.origin === location.origin && requestUrl.pathname.endsWith('/auth/v1/resend');
      const response = await nativeFetch(input, init);
      if (isSignupResend && bodyText) {
        try {
          const requestBody = JSON.parse(bodyText);
          const result = await response.clone().json();
          const email = String(requestBody.email || '').trim().toLowerCase();
          const card = document.querySelector('.acc-auth-card');
          if (requestBody.type === 'signup' && result.otp_required && email && card) {
            const panel = card.nextElementSibling?.classList.contains('cm-otp-panel') ? card.nextElementSibling : makePanel(card);
            showOtp(panel, card, email, result.email_status, 'Back to Login', result.resend_after_seconds);
          }
        } catch { /* Leave the existing login flow untouched if the response is not the OTP resend response. */ }
      }
      return response;
    };
  }

  document.addEventListener('submit', async (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || !form.matches('.acc-auth-card form')) return;
    const card = form.closest('.acc-auth-card');
    if (!card || card.querySelector('.acc-auth-tabs [aria-selected="true"]')?.textContent?.trim() !== 'Register') return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();

    let panel = card.nextElementSibling?.classList.contains('cm-otp-panel') ? card.nextElementSibling : makePanel(card);
    const values = Object.fromEntries(new FormData(form).entries());
    const email = String(values.email || '').trim().toLowerCase();
    const error = (text) => {
      panel.hidden = false;
      card.hidden = true;
      panel.innerHTML = `<h2>Verify Your Email</h2><p class="acc-muted">${escapeHtml(text)}</p><button class="cm-otp-back" type="button">Back to Registration</button>`;
      panel.querySelector('.cm-otp-back').addEventListener('click', () => { panel.hidden = true; card.hidden = false; });
    };
    if (String(values.full_name || '').trim().length < 2 || String(values.phone || '').trim().length < 6 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return error('Please enter your name, phone number, and a valid email address.');
    if (String(values.password || '').length < 8 || String(values.password || '').length > 72) return error('Password must contain 8 to 72 characters.');
    if (values.password !== values.confirm) return error('Passwords do not match.');
    if (!form.querySelector('[name="consent"]')?.checked) return error('Please accept the Privacy Policy.');

    const submit = form.querySelector('[type="submit"]');
    if (submit) submit.disabled = true;
    try {
      const result = demo
      ? { email_status: 'preview', registration_pending: true }
        : await api('signup', { email, password: values.password, data: { full_name: String(values.full_name).trim(), phone: String(values.phone).trim() } });
      if (result.registration_pending !== true) throw new Error('Registration could not be started. Please try again.');
      showOtp(panel, card, email, result.email_status, 'Back to Registration', result.resend_after_seconds);
    } catch (e) {
      error(e instanceof Error ? e.message : 'Registration could not be started. Please try again.');
    } finally { if (submit) submit.disabled = false; }
  }, true);

  function showOtp(panel, card, email, mailStatus, backLabel, resendWait = 60) {
    card.hidden = true;
    panel.hidden = false;
    let seconds = 300;
    let resendSeconds = Math.max(0, Math.min(60, Number(resendWait) || 0));
    panel.innerHTML = `<p class="cm-otp-badge">${demo ? 'PREVIEW-ONLY DEMO' : 'EMAIL VERIFICATION'}</p><h2>Verify Your Email</h2><p class="acc-muted">Enter the six-digit verification code sent to <strong>${escapeHtml(email)}</strong>.</p>${demo ? `<p class="cm-otp-demo-note">Preview-only: no account is created and no email is sent. Demonstration code: <strong>${escapeHtml(demoCode)}</strong>.</p>` : mailStatus === 'not_configured' ? '<p class="cm-otp-note">Email delivery is not configured on this server yet. Please ask the store to finish email setup.</p>' : ''}<form class="cm-otp-form"><div class="cm-otp-inputs" role="group" aria-label="Six-digit verification code">${Array.from({ length: 6 }, (_, i) => `<input aria-label="Digit ${i + 1}" inputmode="numeric" autocomplete="one-time-code" maxlength="1" pattern="[0-9]" required>`).join('')}</div><p class="cm-otp-error" role="alert" hidden></p><p class="cm-otp-time">Code expires in <strong>05:00</strong></p><button class="cm-otp-verify" type="submit">Verify Account</button></form><div class="cm-otp-resend-row"><span>Didn't receive the code?</span> <button class="cm-otp-resend" type="button" disabled>Resend code in 60s</button></div><button class="cm-otp-back" type="button">${escapeHtml(backLabel)}</button>`;
    const form = panel.querySelector('.cm-otp-form');
    const inputs = [...panel.querySelectorAll('.cm-otp-inputs input')];
    const errorBox = panel.querySelector('.cm-otp-error');
    const verify = panel.querySelector('.cm-otp-verify');
    const resend = panel.querySelector('.cm-otp-resend');
    const timer = panel.querySelector('.cm-otp-time strong');
    const back = panel.querySelector('.cm-otp-back');
    resend.disabled = resendSeconds > 0;
    resend.textContent = resendSeconds > 0 ? `Resend code in ${resendSeconds}s` : 'Resend code';
    inputs.forEach((input, i) => {
      input.addEventListener('input', () => {
        const digits = input.value.replace(/\D/g, '').slice(0, inputs.length - i);
        input.value = digits.slice(0, 1);
        if (digits.length > 1) digits.slice(1).split('').forEach((digit, n) => { if (inputs[i + n + 1]) inputs[i + n + 1].value = digit; });
        if (input.value && inputs[Math.min(i + digits.length, inputs.length - 1)]) inputs[Math.min(i + digits.length, inputs.length - 1)].focus();
      });
      input.addEventListener('keydown', e => {
        if (e.key === 'Backspace' && !input.value && inputs[i - 1]) inputs[i - 1].focus();
      });
      input.addEventListener('paste', e => {
        const pasted = e.clipboardData?.getData('text')?.replace(/\D/g, '').slice(0, 6);
        if (!pasted) return;
        e.preventDefault();
        pasted.split('').forEach((digit, n) => { if (inputs[n]) inputs[n].value = digit; });
        inputs[Math.min(pasted.length, 5)]?.focus();
      });
    });
    const showTime = () => { timer.textContent = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`; };
    const interval = setInterval(() => {
      if (!panel.isConnected || panel.hidden) { clearInterval(interval); return; }
      if (seconds > 0) seconds--;
      if (resendSeconds > 0) resendSeconds--;
      showTime();
      resend.disabled = resendSeconds > 0;
      resend.textContent = resendSeconds > 0 ? `Resend code in ${resendSeconds}s` : 'Resend code';
      if (seconds === 0) setError(errorBox, 'This code has expired. Request a new code.');
    }, 1000);
    inputs[0]?.focus();
    back.addEventListener('click', () => { clearInterval(interval); panel.hidden = true; card.hidden = false; });
    resend.addEventListener('click', async () => {
      if (resend.disabled) return;
      resend.disabled = true;
      try {
        if (!demo) await api('otp/resend', { email });
        seconds = 300;
        resendSeconds = 60;
        setError(errorBox, '');
        showTime();
        resend.textContent = 'Code sent. Resend code in 60s';
      } catch (e) {
        setError(errorBox, e instanceof Error ? e.message : 'Could not resend the code.');
        resend.disabled = false;
      }
    });
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const code = inputs.map(input => input.value).join('');
      if (!/^\d{6}$/.test(code)) { setError(errorBox, 'Enter all six digits.'); return; }
      verify.disabled = true;
      setError(errorBox, '');
      try {
        if (demo ? code !== demoCode : !(await api('otp/verify', { email, code })).verified) throw new Error('That code is incorrect. Check it and try again.');
        clearInterval(interval);
        showSuccess(panel, card);
      } catch (e) {
        setError(errorBox, e instanceof Error ? e.message : 'Verification failed. Please try again.');
      } finally { verify.disabled = false; }
    });
  }

  function showSuccess(panel, card) {
    panel.innerHTML = `<div class="cm-otp-success-icon" aria-hidden="true">✓</div><h2>Account Successfully Verified!</h2><p class="acc-muted">Your email has been successfully verified and your account is now active.</p><p class="acc-muted">You can now log in to your account and start shopping.</p>${demo ? '<p class="cm-otp-demo-note">Preview-only demonstration. No account was created or activated.</p>' : ''}<button class="cm-otp-login" type="button">Back to Login</button>`;
    panel.querySelector('.cm-otp-login').addEventListener('click', () => {
      panel.hidden = true;
      card.hidden = false;
      card.querySelector('.acc-auth-tabs [role="tab"]')?.click();
    });
  }
})();