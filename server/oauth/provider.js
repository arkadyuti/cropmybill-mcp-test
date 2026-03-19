const { randomUUID } = require('node:crypto');
const { clientsStore, codesStore, tokensStore } = require('./store.js');
const { renderAuthorizePage } = require('./authorize-page.js');
const { InvalidRequestError } = require('@modelcontextprotocol/sdk/server/auth/errors.js');

class CropMyBillAuthProvider {
  get clientsStore() {
    return clientsStore;
  }

  async authorize(client, params, res) {
    const { username, password, decision } = res.locals;

    console.log('[oauth:authorize] client=%s scopes=%s redirect=%s has_creds=%s',
      client.client_id, params.scopes?.join(','), params.redirectUri, !!username);

    // First visit (GET) or no credentials yet — render login page
    if (!username) {
      console.log('[oauth:authorize] no credentials, rendering login page');
      res.status(200).send(renderAuthorizePage(client, params));
      return;
    }

    // User clicked Deny
    if (decision === 'deny') {
      console.log('[oauth:authorize] user denied authorization');
      throw new InvalidRequestError('User denied authorization');
    }

    // Validate credentials
    const validUser = process.env.OAUTH_USER;
    const validPass = process.env.OAUTH_PASS;

    if (!validUser || !validPass) {
      console.log('[oauth:authorize] OAUTH_USER/OAUTH_PASS not configured');
      res.status(200).send(renderAuthorizePage(client, params, 'Server auth not configured'));
      return;
    }

    if (username !== validUser || password !== validPass) {
      console.log('[oauth:authorize] invalid credentials for user=%s', username);
      res.status(200).send(renderAuthorizePage(client, params, 'Invalid username or password'));
      return;
    }

    // Credentials valid — generate auth code and redirect
    const code = randomUUID();
    console.log('[oauth:authorize] credentials valid, generated code=%s', code);

    codesStore.store(code, { client, params });

    const redirectUrl = new URL(params.redirectUri);
    redirectUrl.searchParams.set('code', code);
    if (params.state) {
      redirectUrl.searchParams.set('state', params.state);
    }

    console.log('[oauth:authorize] redirecting to %s', redirectUrl.toString());
    res.redirect(redirectUrl.toString());
  }

  async challengeForAuthorizationCode(_client, authorizationCode) {
    console.log('[oauth:challenge] code=%s', authorizationCode);
    const codeData = codesStore.get(authorizationCode);
    if (!codeData) {
      console.log('[oauth:challenge] invalid code');
      throw new Error('Invalid authorization code');
    }
    return codeData.params.codeChallenge;
  }

  async exchangeAuthorizationCode(client, authorizationCode, _codeVerifier) {
    console.log('[oauth:exchange-code] client=%s code=%s', client.client_id, authorizationCode);
    const codeData = codesStore.get(authorizationCode);
    if (!codeData) {
      console.log('[oauth:exchange-code] invalid code');
      throw new Error('Invalid authorization code');
    }

    if (codeData.client.client_id !== client.client_id) {
      console.log('[oauth:exchange-code] client mismatch: expected=%s got=%s', codeData.client.client_id, client.client_id);
      throw new Error('Authorization code was not issued to this client');
    }

    codesStore.delete(authorizationCode);

    const accessToken = randomUUID();
    const refreshToken = randomUUID();
    const expiresAt = Date.now() + 3600000; // 1 hour

    const scopes = codeData.params.scopes || [];
    const resource = codeData.params.resource;

    tokensStore.storeAccessToken(accessToken, {
      clientId: client.client_id,
      scopes,
      expiresAt,
      resource,
    });

    tokensStore.storeRefreshToken(refreshToken, {
      clientId: client.client_id,
      scopes,
      resource,
    });

    console.log('[oauth:exchange-code] issued access_token=%s refresh_token=%s scopes=%s', accessToken, refreshToken, scopes.join(','));

    return {
      access_token: accessToken,
      token_type: 'bearer',
      expires_in: 3600,
      refresh_token: refreshToken,
      scope: scopes.join(' '),
    };
  }

  async exchangeRefreshToken(client, refreshToken, scopes, _resource) {
    console.log('[oauth:refresh] client=%s refresh_token=%s', client.client_id, refreshToken);
    const tokenData = tokensStore.getRefreshToken(refreshToken);
    if (!tokenData) {
      console.log('[oauth:refresh] invalid refresh token');
      throw new Error('Invalid refresh token');
    }

    if (tokenData.clientId !== client.client_id) {
      console.log('[oauth:refresh] client mismatch');
      throw new Error('Refresh token was not issued to this client');
    }

    // Rotate tokens
    tokensStore.deleteRefreshToken(refreshToken);

    const newAccessToken = randomUUID();
    const newRefreshToken = randomUUID();
    const expiresAt = Date.now() + 3600000;
    const finalScopes = scopes && scopes.length > 0 ? scopes : tokenData.scopes;

    tokensStore.storeAccessToken(newAccessToken, {
      clientId: client.client_id,
      scopes: finalScopes,
      expiresAt,
      resource: tokenData.resource,
    });

    tokensStore.storeRefreshToken(newRefreshToken, {
      clientId: client.client_id,
      scopes: finalScopes,
      resource: tokenData.resource,
    });

    console.log('[oauth:refresh] rotated to access_token=%s refresh_token=%s', newAccessToken, newRefreshToken);

    return {
      access_token: newAccessToken,
      token_type: 'bearer',
      expires_in: 3600,
      refresh_token: newRefreshToken,
      scope: finalScopes.join(' '),
    };
  }

  async verifyAccessToken(token) {
    const tokenData = tokensStore.getAccessToken(token);
    if (!tokenData) {
      console.log('[oauth:verify] invalid token=%s', token);
      throw new Error('Invalid access token');
    }

    if (tokenData.expiresAt < Date.now()) {
      console.log('[oauth:verify] expired token=%s', token);
      tokensStore.deleteAccessToken(token);
      throw new Error('Access token expired');
    }

    console.log('[oauth:verify] valid token=%s client=%s scopes=%s', token, tokenData.clientId, tokenData.scopes.join(','));

    return {
      token,
      clientId: tokenData.clientId,
      scopes: tokenData.scopes,
      expiresAt: Math.floor(tokenData.expiresAt / 1000),
      resource: tokenData.resource,
    };
  }

  async revokeToken(_client, request) {
    console.log('[oauth:revoke] token=%s', request.token);
    tokensStore.revokeByToken(request.token);
  }
}

module.exports = { provider: new CropMyBillAuthProvider() };
