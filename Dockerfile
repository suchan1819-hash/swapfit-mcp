FROM node:20-alpine
WORKDIR /app
COPY package.json kb.js tools.js server.js node.js ./
ENV PORT=8000
EXPOSE 8000
CMD ["node", "node.js"]
