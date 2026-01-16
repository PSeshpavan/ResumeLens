FROM node:20-alpine

WORKDIR /app

COPY package.json .
RUN npm install

COPY . .

# Install angular cli globally just in case or use npx
RUN npm install -g @angular/cli@17

EXPOSE 4200

CMD ["ng", "serve", "--host", "0.0.0.0"]
