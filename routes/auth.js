const express = require("express");
const router = express.Router();
const svgCaptcha = require("svg-captcha");
const speakeasy = require("speakeasy");
const QRCode = require("qrcode");

// Mostrar formulario de login
router.get("/", (req, res) => {
  res.render("login", {
    error: null,
    captchaSvg: req.session.captchaSvg || null,
  });
});

// Endpoint que genera el captcha
router.get("/captcha", (req, res) => {
  const captcha = svgCaptcha.create({
    size: 5,
    noise: 2,
    color: true,
    background: "#ccf2ff",
  });
  req.session.captcha = captcha.text;
  req.session.captchaSvg = captcha.data;
  res.type("svg");
  res.status(200).send(captcha.data);
});

// Procesar login (captcha + pass)
router.post("/login", (req, res) => {
  const { username, password, captcha } = req.body;

  // Validar captcha
  const captchaOk =
    captcha &&
    req.session.captcha &&
    captcha.toLowerCase() === req.session.captcha.toLowerCase();

  req.session.captcha = null;
  req.session.captchaSvg = null;

  if (!captchaOk) {
    const newCaptcha = svgCaptcha.create({
      size: 5,
      noise: 2,
      color: true,
      background: "#ccf2ff",
    });
    req.session.captcha = newCaptcha.text;
    req.session.captchaSvg = newCaptcha.data;
    return res.render("login", {
      error: "Captcha incorrecto. Inténtalo de nuevo.",
      captchaSvg: newCaptcha.data,
    });
  }

  // Validar usuario/contraseña
  if (username === "admin" && password === "123456") {
    // Si tiene 2FA activado → pedir código
    if (req.session.secret_2fa) {
      req.session.pending2FA = true;
      return res.redirect("/2fa-login");
    }
    // Si no tiene 2FA → ofrecer configurarlo
    return res.redirect("/2fa-setup");
  } else {
    const newCaptcha = svgCaptcha.create({
      size: 5,
      noise: 2,
      color: true,
      background: "#ccf2ff",
    });
    req.session.captcha = newCaptcha.text;
    req.session.captchaSvg = newCaptcha.data;
    return res.render("login", {
      error: "Usuario o contraseña incorrectos.",
      captchaSvg: newCaptcha.data,
    });
  }
});

// Configurar 2FA (mostrar QR)
router.get("/2fa-setup", (req, res) => {
  const secret = speakeasy.generateSecret({ name: "LoginSeguro" });
  req.session.temp_secret = secret;

  QRCode.toDataURL(secret.otpauth_url, (err, data_url) => {
    res.render("2fa-setup", {
      qrCode: data_url,
      secret: secret.base32,
    });
  });
});

// Verificar código inicial de configuración 2FA
router.post("/2fa-verify", (req, res) => {
  const { token } = req.body;
  const secret = req.session.temp_secret;

  const verified = speakeasy.totp.verify({
    secret: secret.base32,
    encoding: "base32",
    token,
    window: 1,
  });

  if (verified) {
    req.session.secret_2fa = secret; // en prod guarda en DB
    req.session.authenticated = true;
    return res.send("✅ 2FA activado y login exitoso");
  } else {
    return res.send("❌ Código incorrecto");
  }
});

// Página para ingresar código en login
router.get("/2fa-login", (req, res) => {
  if (!req.session.pending2FA) return res.redirect("/");
  res.render("2fa-login");
});

// Verificar código en login
router.post("/2fa-login", (req, res) => {
  const { token } = req.body;
  const secret = req.session.secret_2fa;

  const verified = speakeasy.totp.verify({
    secret: secret.base32,
    encoding: "base32",
    token,
    window: 1,
  });

  if (verified) {
    req.session.authenticated = true;
    req.session.pending2FA = false;
    return res.send("Login + 2FA exitoso");
  } else {
    return res.send(" Código 2FA incorrecto");
  }
});

module.exports = router;
