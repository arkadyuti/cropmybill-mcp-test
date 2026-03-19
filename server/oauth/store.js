const { randomUUID } = require('node:crypto');

class ClientsStore {
  constructor() {
    this.clients = new Map();
  }

  async getClient(clientId) {
    console.log('[store:clients] getClient id=%s found=%s', clientId, this.clients.has(clientId));
    return this.clients.get(clientId);
  }

  async registerClient(clientMetadata) {
    console.log('[store:clients] registerClient id=%s name=%s', clientMetadata.client_id, clientMetadata.client_name);
    this.clients.set(clientMetadata.client_id, clientMetadata);
    return clientMetadata;
  }
}

class CodesStore {
  constructor() {
    this.codes = new Map();
  }

  store(code, data) {
    console.log('[store:codes] store code=%s client=%s', code, data.client.client_id);
    this.codes.set(code, { ...data, createdAt: Date.now() });
  }

  get(code) {
    const found = this.codes.has(code);
    console.log('[store:codes] get code=%s found=%s', code, found);
    return this.codes.get(code);
  }

  delete(code) {
    console.log('[store:codes] delete code=%s', code);
    this.codes.delete(code);
  }
}

class TokensStore {
  constructor() {
    this.accessTokens = new Map();
    this.refreshTokens = new Map();
  }

  storeAccessToken(token, data) {
    console.log('[store:tokens] storeAccessToken token=%s client=%s', token, data.clientId);
    this.accessTokens.set(token, data);
  }

  getAccessToken(token) {
    const found = this.accessTokens.has(token);
    console.log('[store:tokens] getAccessToken token=%s found=%s', token, found);
    return this.accessTokens.get(token);
  }

  deleteAccessToken(token) {
    console.log('[store:tokens] deleteAccessToken token=%s', token);
    this.accessTokens.delete(token);
  }

  storeRefreshToken(token, data) {
    console.log('[store:tokens] storeRefreshToken token=%s client=%s', token, data.clientId);
    this.refreshTokens.set(token, data);
  }

  getRefreshToken(token) {
    const found = this.refreshTokens.has(token);
    console.log('[store:tokens] getRefreshToken token=%s found=%s', token, found);
    return this.refreshTokens.get(token);
  }

  deleteRefreshToken(token) {
    console.log('[store:tokens] deleteRefreshToken token=%s', token);
    this.refreshTokens.delete(token);
  }

  revokeByToken(token) {
    console.log('[store:tokens] revokeByToken token=%s', token);
    if (this.accessTokens.has(token)) {
      this.accessTokens.delete(token);
    }
    if (this.refreshTokens.has(token)) {
      this.refreshTokens.delete(token);
    }
  }
}

module.exports = {
  clientsStore: new ClientsStore(),
  codesStore: new CodesStore(),
  tokensStore: new TokensStore(),
};
