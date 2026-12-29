/**
 * ESLint 8 + typescript-eslint 7. Formatting is Prettier's job (`npm run format`),
 * so `eslint-config-prettier` turns off every stylistic rule that would clash.
 */
module.exports = {
  root: true,
  parser: '@typescript-eslint/parser',
  parserOptions: {
    project: 'tsconfig.json',
    tsconfigRootDir: __dirname,
    sourceType: 'module',
  },
  plugins: ['@typescript-eslint'],
  extends: ['plugin:@typescript-eslint/recommended', 'prettier'],
  env: { node: true, jest: true },
  ignorePatterns: ['.eslintrc.cjs', 'dist', 'coverage', 'src/migrations/**', '*.cjs'],
  rules: {
    // `any` is still common around Sequelize raw results; flag it without blocking.
    '@typescript-eslint/no-explicit-any': 'warn',
    // `_`-prefixed names are intentionally unused (e.g. destructuring to drop a key).
    '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true }],
    '@typescript-eslint/explicit-function-return-type': 'off',
    '@typescript-eslint/explicit-module-boundary-types': 'off',
    '@typescript-eslint/interface-name-prefix': 'off',
  },
};
