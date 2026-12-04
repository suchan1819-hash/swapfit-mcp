FROM node:22-alpine
# 외부 패키지를 쓰지 않으므로 이미지에 기본 포함된 npm·yarn·corepack을 지워 취약점 표면을 없앱니다
RUN rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /usr/local/bin/yarn /usr/local/bin/yarnpkg /opt/yarn* /root/.npm
WORKDIR /app
COPY package.json kb.js tools.js server.js node.js ./
ENV PORT=8000
EXPOSE 8000
USER node
CMD ["node", "node.js"]
