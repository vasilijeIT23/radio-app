# Node 22: vite 8 requires ^20.19.0 || >=22.12.0, and Node 20 is EOL.
FROM node:22-alpine AS build

WORKDIR /app

# pnpm-lock.yaml is lockfileVersion 9.0 and package.json has no
# packageManager field, so pin the major explicitly rather than
# relying on whatever corepack defaults to.
RUN npm install -g pnpm@10

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
