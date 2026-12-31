# Attendance App

An Expo (React Native) app for schools to record attendance by term and subject.
Schools sign up by themselves. Admins manage classes, students, subjects, terms and people.
Teachers and class representatives (CRs) take attendance for the classes they are assigned to.

Data is stored online in [Supabase](https://supabase.com). Attendance can be marked offline and
uploads once the phone is online again.

## Develop

```sh
npm install
npm start      # start the Expo dev server
npm run web    # run in a browser
npm test       # run the app tests
npm run test:db  # run the database access tests
```

The screens are in `src/screens/`. `src/lib/api.js` talks to Supabase, and `src/lib/offline.js` keeps
the copy on the phone and the upload queue.

## Database

`supabase/migrations/` holds the tables and the access rules that keep each school's data separate.
To set up a new project, run each file once, in order, in the Supabase SQL editor.

Two settings are needed under Authentication in Supabase:

- **Emails > SMTP settings:** a mail account that sends password reset codes.
- **Emails > Reset password template:** must contain `{{ .Token }}`, because the app asks for a code
  and does not use the link.

`docs/` holds the privacy policy and the account deletion page, served by GitHub Pages.

The app connects to the project in `src/lib/config.js`. To use another one, copy `.env.example` to
`.env` and fill it in.
