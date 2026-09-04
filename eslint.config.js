import js from '@eslint/js'
import react from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'

export default [
  {
    ignores: [
      'dist/**', 'node_modules/**', 'functions/**', 'public/**', '.wrangler/**',
      // Not application code, and the reason `npm run lint` was unusable as a
      // CI gate: 6003 of its 6004 errors lived here. Design/ holds the redesign
      // handoff artifacts (reference snippets, not shipped), verify-artifacts/
      // holds throwaway one-shot verification scripts pasted into a browser,
      // and .claude/ holds agent workflow scripts. src/ was already clean — the
      // noise was hiding that, so nobody could gate on it.
      'Design/**', 'verify-artifacts/**', '.claude/**',
    ],
  },
  js.configs.recommended,
  {
    files: ['**/*.{js,jsx}'],
    plugins: { react, 'react-hooks': reactHooks },
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.browser, ...globals.node },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    settings: { react: { version: '18' } },
    rules: {
      ...react.configs.recommended.rules,
      ...reactHooks.configs.recommended.rules,

      // strict — these would have caught yesterday's two bugs
      'no-undef': 'error',
      'no-use-before-define': ['error', { functions: false, classes: true, variables: true }],
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',

      // relax for this codebase
      'react/prop-types': 'off',
      'react/react-in-jsx-scope': 'off',
      'react/jsx-uses-react': 'off',
      'react/no-unknown-property': ['error', { ignore: ['css'] }],
      'react/no-unescaped-entities': 'off',
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'no-empty': ['warn', { allowEmptyCatch: true }],
    },
  },
  {
    files: ['*.config.js', 'scripts/**/*.js'],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    // Node-testerna (node --test). .mjs faller utanför blocket ovan, som bara
    // matchar {js,jsx}, så utan det här känner ESLint inte igen ens btoa/console.
    files: ['tests/**/*.mjs'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.node, ...globals.browser },
    },
  },
  {
    // Eval harnesses are node scripts (process/console/fetch); some modules also
    // ship in-page functions run via page.evaluate (document/window/getComputedStyle),
    // so grant both. Covers evals/conductor, evals/design-lint, evals/design-judge.
    files: ['evals/**/*.mjs'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.node, ...globals.browser },
    },
  },
  {
    // Mätverktygen (tools/) är Node-skript som körs för hand: de hämtar från
    // riktiga butiker och skriver fixturer. Samma skäl som blocken ovan —
    // `eslint .` täcker hela repot, och utan det här blir CI röd på `fetch`
    // och `process` i ett skript som aldrig ska köras i en webbläsare.
    files: ['tools/**/*.mjs'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.node },
    },
  },
]
