'use strict';
/* node scripts/passwort.js "neues Passwort"  ->  Wert für ADMIN_PASSWORD_HASH */
const c = require('crypto'), s = c.randomBytes(16); console.log(`scrypt$${s.toString('hex')}$${c.scryptSync(process.argv[2] || '', s, 32).toString('hex')}`);
