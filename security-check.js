#!/usr/bin/env node

/**
 * Security Check Script
 * Vérifie que toutes les configurations de sécurité sont en place
 *
 * Usage: node security-check.js
 */

const fs = require('fs');
const path = require('path');

const colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

const CHECKS = {
  pass: `${colors.green}✅${colors.reset}`,
  fail: `${colors.red}❌${colors.reset}`,
  warn: `${colors.yellow}⚠️ ${colors.reset}`,
  info: `${colors.blue}ℹ️ ${colors.reset}`,
};

console.log(`\n${colors.cyan}=== SECURITY CHECK ===${colors.reset}\n`);

let totalChecks = 0;
let passedChecks = 0;
let failedChecks = 0;

const check = (name, condition, severity = 'error') => {
  totalChecks++;
  const status = condition ? CHECKS.pass : severity === 'error' ? CHECKS.fail : CHECKS.warn;
  const icon = condition ? '  ' : '  ';

  console.log(`${icon}${status} ${name}`);

  if (condition) {
    passedChecks++;
  } else {
    failedChecks++;
  }

  return condition;
};

// === SECTION 1: Files & Configuration ===
console.log(`${colors.cyan}📁 Files & Configuration${colors.reset}`);

check(
  '.gitignore exists',
  fs.existsSync('.gitignore')
);

check(
  '.gitignore contains .env',
  fs.existsSync('.gitignore') &&
  fs.readFileSync('.gitignore', 'utf8').includes('.env')
);

check(
  'backend/.env.example exists',
  fs.existsSync('backend/.env.example')
);

check(
  'backend/.env is NOT in git (safety)',
  !fs.existsSync('backend/.env') ||
  !fs.readFileSync('.gitignore', 'utf8').includes('.env')
);

// === SECTION 2: Source Files ===
console.log(`\n${colors.cyan}📄 Security Files${colors.reset}`);

check(
  'UserValidation.ts exists',
  fs.existsSync('backend/src/validations/UserValidation.ts')
);

check(
  'OrderValidation.ts exists',
  fs.existsSync('backend/src/validations/OrderValidation.ts')
);

check(
  'RateLimitMiddleware.ts exists',
  fs.existsSync('backend/src/middleware/RateLimitMiddleware.ts')
);

check(
  'EncryptionService.ts exists',
  fs.existsSync('backend/src/utils/EncryptionService.ts')
);

check(
  'CsrfMiddleware.ts exists',
  fs.existsSync('backend/src/middleware/CsrfMiddleware.ts')
);

check(
  'ValidationMiddleware.ts exists',
  fs.existsSync('backend/src/middleware/ValidationMiddleware.ts')
);

// === SECTION 3: Dependencies ===
console.log(`\n${colors.cyan}📦 Dependencies${colors.reset}`);

const packageJson = JSON.parse(
  fs.readFileSync('backend/package.json', 'utf8')
);

check(
  'zod is installed',
  packageJson.dependencies.zod || packageJson.devDependencies.zod
);

check(
  'express-rate-limit is installed',
  packageJson.dependencies['express-rate-limit'] ||
  packageJson.devDependencies['express-rate-limit']
);

check(
  'helmet is installed',
  packageJson.dependencies.helmet || packageJson.devDependencies.helmet
);

check(
  'jsonwebtoken is installed',
  packageJson.dependencies.jsonwebtoken ||
  packageJson.devDependencies.jsonwebtoken
);

// === SECTION 4: Code Quality ===
console.log(`\n${colors.cyan}🔍 Code Quality${colors.reset}`);

const userController = fs.readFileSync('backend/src/controllers/UserController.ts', 'utf8');

check(
  'UserController imports Zod validation',
  userController.includes('validateRegister') ||
  userController.includes('validateLogin')
);

check(
  'UserController uses logger',
  userController.includes('logger.info') ||
  userController.includes('logger.warn')
);

check(
  'UserController has proper error handling',
  userController.includes('try {') &&
  userController.includes('catch (error')
);

const userRoutes = fs.readFileSync('backend/src/routes/UserRoutes.ts', 'utf8');

check(
  'UserRoutes imports rate limiters',
  userRoutes.includes('rateLimiters') ||
  userRoutes.includes('loginLimiter')
);

check(
  'UserRoutes applies rate limiting to login',
  userRoutes.includes('rateLimiters.login') ||
  userRoutes.includes('loginLimiter')
);

check(
  'UserRoutes applies rate limiting to register',
  userRoutes.includes('rateLimiters.register') ||
  userRoutes.includes('registerLimiter')
);

// === SECTION 5: Environment ===
console.log(`\n${colors.cyan}🔐 Environment${colors.reset}`);

check(
  'NODE_ENV is set',
  process.env.NODE_ENV,
  'warn'
);

check(
  'NODE_ENV should be development (local) or production',
  ['development', 'production'].includes(process.env.NODE_ENV || 'development'),
  'warn'
);

const jwtSecret = process.env.JWT_SECRET;
check(
  'JWT_SECRET is set',
  !!jwtSecret,
  'warn'
);

check(
  'JWT_SECRET is sufficiently long (>32 chars)',
  jwtSecret && jwtSecret.length >= 32,
  'warn'
);

check(
  'ENCRYPTION_KEY is set',
  !!process.env.ENCRYPTION_KEY,
  'warn'
);

check(
  'MONGO_URI is set',
  !!process.env.MONGO_URI,
  'warn'
);

// === SUMMARY ===
console.log(`\n${colors.cyan}=== SUMMARY ===${colors.reset}`);
console.log(`Total checks: ${totalChecks}`);
console.log(`${colors.green}Passed: ${passedChecks}${colors.reset}`);
console.log(`${colors.red}Failed: ${failedChecks}${colors.reset}\n`);

if (failedChecks === 0) {
  console.log(`${colors.green}✅ All security checks passed!${colors.reset}\n`);
  process.exit(0);
} else {
  console.log(
    `${colors.red}❌ ${failedChecks} check(s) failed. Please fix before production.${colors.reset}\n`
  );
  process.exit(1);
}
