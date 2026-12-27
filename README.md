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
npm test       # run the tests
```

The app's screens are in `src/screens/SchoolApp.js`, and its data rules are in `src/utils/`.
