# Admin login

    Email:    admin@accredo.edu
    Password: Admin@123

Run `npm install` then `npm start`. On every start the server makes sure this admin
account exists, is active, and has the Admin role (it also renames any old
`@ecredo.edu` accounts to `@accredo.edu`).

Forgot / changed the password and locked yourself out?

    npm run reset-admin      # resets admin password back to Admin@123 (or ADMIN_PASSWORD from .env)

Optional .env overrides: ADMIN_EMAIL, ADMIN_PASSWORD
