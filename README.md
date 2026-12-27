# Attendance App

An Expo (React Native) app for schools to record attendance by term and subject.
An administrator manages terms, students, subjects and class representatives (CRs).
CRs take attendance, and everyone can view percentage reports.

Data is currently stored only on the device.

## Develop

```sh
npm install
npm start      # start the Expo dev server
npm run web    # run in a browser
npm test       # run the app tests
npm run test:db  # run the database access tests
```

The app's screens are in `src/screens/SchoolApp.js`, and its data rules are in `src/utils/`.

## Database

The app is moving to [Supabase](https://supabase.com). `supabase/migrations/` holds the tables and
the access rules that keep each school's data separate. To set up a new project, run each file once,
in order, in the Supabase SQL editor. The app does not use the database yet.
