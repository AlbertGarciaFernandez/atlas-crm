import ts from '@typescript-eslint/eslint-plugin';
import parser from '@typescript-eslint/parser';
import hooks from 'eslint-plugin-react-hooks';

export default [
  {
    files: ['react-ui/**/*.{ts,tsx}', 'src/**/*.ts'],
    languageOptions: {parser},
    plugins: {'@typescript-eslint': ts},
    rules: {
      eqeqeq: ['error', 'always', {null: 'ignore'}],
      'no-debugger': 'error',
      'prefer-const': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  {
    files: ['react-ui/**/*.{ts,tsx}'],
    plugins: {'react-hooks': hooks},
    rules: {'react-hooks/rules-of-hooks': 'error', 'react-hooks/exhaustive-deps': 'error'},
  },
  {
    files: [
      'react-ui/app/*.{ts,tsx}',
      'react-ui/main.tsx',
      'react-ui/{Bookings,Suppliers}.tsx',
      'react-ui/features/demo/Overview.tsx',
      'react-ui/ui/SubmitForm.tsx',
    ],
    rules: {'@typescript-eslint/no-unused-vars': 'error'},
  },
];
