/**
 * ESLint, en configuration plate.
 *
 * Le filet générique. Les règles **propres au produit** vivent ailleurs, et
 * volontairement : `src/architecture.test.ts` tient les couches, et
 * `src/i18n/i18n.test.ts` tient la traduction. Un test échoue avec une
 * explication ; une règle ESLint maison se contourne d'un commentaire.
 */
import globals from 'globals'
import js from '@eslint/js'
import ts from 'typescript-eslint'
import vue from 'eslint-plugin-vue'
import prettier from 'eslint-config-prettier'

export default ts.config(
  {
    ignores: ['dist/**', 'src-tauri/target/**', 'src-tauri/gen/**'],
  },

  {
    /*
     * Le code tourne dans un webview : `document`, `HTMLElement`, `fetch` et
     * les autres existent. Sans cette déclaration, `no-undef` les signale
     * toutes, et c'est le gros du bruit.
     */
    languageOptions: { globals: { ...globals.browser } },
  },

  js.configs.recommended,
  ...ts.configs.recommended,
  ...vue.configs['flat/recommended'],

  {
    files: ['**/*.vue'],
    languageOptions: {
      parserOptions: { parser: ts.parser },
    },
  },

  {
    rules: {
      /*
       * Les noms de composants à un seul mot sont assumés : `Tabs`, `Search`,
       * `Preview`. La règle protège d'une collision avec une balise HTML, ce
       * qui ne se produit pas ici et coûterait des noms moins clairs.
       */
      'vue/multi-word-component-names': 'off',

      /*
       * `v-html` est utilisé pour le Markdown rendu et pour les messages du
       * catalogue — jamais pour de la saisie utilisateur brute. Chaque usage
       * porte son `eslint-disable-next-line` et sa justification : la règle
       * reste donc active, c'est elle qui force à les écrire.
       */

      // Un `_` en tête dit « je sais, et c'est voulu » — notamment pour les
      // destructurations qui écartent un champ.
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' },
      ],

      // Les API tierces (ProseMirror, mdast, Tauri) traversent le code avec des
      // types qui ne s'alignent pas. L'interdire pousserait à des assertions
      // moins lisibles que l'`any` local et commenté.
      '@typescript-eslint/no-explicit-any': 'off',
    },
  },

  {
    files: ['**/*.test.ts'],
    rules: {
      // Un test vérifie souvent une forme que le typage ne sait pas décrire.
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },

  // En dernier : désactive tout ce qui entrerait en conflit avec Prettier.
  prettier,
)
