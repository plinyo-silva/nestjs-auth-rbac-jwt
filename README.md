# NestJS Auth RBAC JWT

## 📌 Overview
A complete authentication system built with NestJS, including JWT authentication, refresh tokens, and role-based access control (RBAC).

## 🚀 Features
- User authentication (login/register)
- JWT + refresh token flow
- Role-based access control (RBAC)
- Protected routes
- Token invalidation (logout)

## 🛠️ Tech Stack
- NestJS
- TypeScript
- PostgreSQL
- JWT

## 📐 Architecture
- Modular structure (Auth, Users, Roles)
- Middleware for authorization
- Separation of concerns (controllers, services, repositories)
## Project setup

```bash
$ yarn install
```

## Compile and run the project

```bash
# development
$ yarn run start

# watch mode
$ yarn run start:dev

# production mode
$ yarn run start:prod
```

## Run tests

```bash
# unit tests
$ yarn run test

# e2e tests
$ yarn run test:e2e

# test coverage
$ yarn run test:cov
```