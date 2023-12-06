# web-console

The Parcelry console: the web app merchants and Parcelry staff use to place and
follow orders.

This project was bootstrapped with [Create React App](https://github.com/facebook/create-react-app).

## Getting started

You need Node 18 and a running core-api.

```sh
cp .env.example .env.local
yarn install
yarn start
```

The app opens on http://localhost:3000 and talks to the API configured in
`REACT_APP_API_URL`.

## Available scripts

### `yarn start`

Runs the app in development mode. The page reloads when you make changes.

### `yarn test`

Launches the test runner in interactive watch mode.

### `yarn build`

Builds the app for production to the `build` folder.
