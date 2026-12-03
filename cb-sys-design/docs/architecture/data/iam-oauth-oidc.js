SD.register({
  slug: 'iam-oauth-oidc',
  domain: 7,
  title: 'Identity & Access: OAuth, OIDC, JWT',
  examples: 'Keycloak, Okta, Spring Security, Zanzibar',
  tagline: 'Check <b>who</b> the user is once, in one trusted place. Give each app a <b>token that expires soon and allows only a few things</b>, and never the password. Let every service check that token, and its own <b>rules</b>, on every call.',
  tldr: {
    problem: 'Many apps and services need to know who is calling and what that caller may do. If apps pass passwords around, or each service builds its own login, passwords leak, and a simple request like "disable this user everywhere" becomes impossible.',
    idea: 'One trusted service, the <b>authorization server</b>, logs the user in and hands out <b>access tokens</b>: short-lived passes that name the user, the app and what the app may do (its <b>scopes</b>). Three standards describe this. <b>OAuth 2.0</b> defines how an app gets a token without ever seeing the password. <b>OpenID Connect (OIDC)</b> adds the login itself: it tells the app who the user is. A <b>JSON Web Token (JWT)</b> is the usual token format: signed JSON. Each API checks the signature itself, using public keys that the server publishes as a JSON Web Key Set (JWKS). Then a <b>policy</b> decides the specific action. The three common policy styles are role-based (RBAC), attribute-based (ABAC) and relationship-based (ReBAC) access control.',
    insight: 'OAuth is about <b>letting an app act for you with limited rights</b> (delegated authorisation). It is not a login protocol. OIDC adds the login, through a second token called the ID token. A good interview answer: "Authorization Code flow with PKCE (Proof Key for Code Exchange, said pixy) for every app a person uses; client credentials for programs with no user; keep tokens out of the browser with a backend for frontend (BFF); JWTs that live 5 to 15 minutes; and the permission check done inside each service, not only at the gateway."',
    numbers: [
      { v: '4 roles', l: 'resource owner (the user), client (the app), authorization server, resource server (the API). Defined in RFC 6749 (2012); a Request for Comments (RFC) is an internet standard document' },
      { v: '43–128', l: 'characters in a PKCE code_verifier, the one-time secret the app creates (RFC 7636, 2015)' },
      { v: '< 10 ms', l: 'time within which 95% of permission checks finish (the 95th percentile, p95) in Zanzibar, the authorisation system at Google, over trillions of access control lists (ACLs) (Google, USENIX ATC 2019)' }
    ]
  },

  intro: {
    what: 'Every request to a system raises two questions. <b>Authentication</b>: who is this? <b>Authorisation</b>: are they allowed to do this? Identity and access management (IAM) is the part of a system that answers both. The simplest answer is a username and password checked by each app. That stops working as soon as there are several apps, or apps written by other companies.<br><br>The modern answer has four roles. The <b>resource owner</b> is the user who owns the data. The <b>client</b> is the app that wants to use that data. The <b>resource server</b> is the API that holds the data. The <b>authorization server</b> is the one trusted place where users log in. Keycloak, Okta and "Sign in with Google" are authorization servers.<br><br><b>OAuth 2.0</b> is the standard that connects them. The app sends the user to the authorization server. The user logs in <i>there</i> and approves what the app asks for. The app gets back an <b>access token</b>: a pass that says which user, which app, which permissions (<b>scopes</b>, such as <code>photos:read</code>) and until when. The app shows the token to the API. The app never sees the password.<br><br>OAuth alone only says what the app may do. <b>OpenID Connect (OIDC)</b> is a small layer on top that adds login. Besides the access token, the app gets an <b>ID token</b> that states who the user is. That is what a "Sign in with…" button uses.<br><br>Most tokens are <b>JSON Web Tokens (JWTs)</b>: a piece of JSON signed by the authorization server. The API checks the signature with the public keys of the server, so it needs no network call to validate a token. The price: a signed token stays valid until it expires, even if the user was disabled a minute ago. So access tokens are kept short-lived (5 to 15 minutes), and a longer-lived <b>refresh token</b> is used to get new ones.<br><br>A valid token only proves who is calling. Whether Ana may cancel order 42 is a separate decision, made by a <b>policy</b>: by roles (RBAC), by attributes such as owner and region (ABAC), or by relationships such as "is a member of the team that owns this folder" (ReBAC). Why all this matters: get it right once and every app gets single sign-on, limited access and one place to switch a user off. Get it wrong and one leaked token or one missing check exposes every user.',
    analogy: {
      icon: '🏨',
      title: 'A hotel key card',
      text: 'At check-in the <b>front desk</b> checks your passport once (authentication). It gives you a <b>key card</b> that opens your room and the gym, and stops working at checkout (an access token with scopes and an expiry). Each <b>door checks the card itself</b> without phoning the desk (local token validation). The analogy breaks in one important way: a lost card keeps working until it expires unless the desk can reach every lock, which is exactly the revocation problem with self-contained tokens.'
    },
    problem: 'A photo-printing app wants your pictures from a cloud drive. The naive way is to type your drive password into the printing app.<br><br><b>What goes wrong.</b> The password opens everything, so the app can also read your mail. It works for ever, not just for this one order. If the printing app is broken into, your password is stolen. And the only way to cut off this one app is to change your password, which cuts off every other app too.<br><br><b>With OAuth</b> the app sends you to the login page of the cloud drive. You log in there and approve "read photos". The app receives a token that allows only <code>photos:read</code> and expires after 10 minutes. It cannot read mail. You can cancel this one app in your account settings, and your password was never shared.<br><br>The question: <b>how do you let an app act for a user with limited rights that can be taken back, without the app ever seeing the password?</b>',
    story: [
      {
        stage: 'naive',
        title: 'Give the app your password',
        text: 'The app asks for your <b>username and password</b>, stores them, and sends them with every API call. Each API checks the password against the user database (DB). It needs no extra servers. <b>This works until</b> a second app or a second service appears, or the app is broken into: then the password is everywhere.',
        scene: {
          nodes: [
            { id: 'user', label: 'You', sub: 'type password', kind: 'person', at: [70, 0] },
            { id: 'app', label: 'Printing app', sub: 'stores password', kind: 'client', at: [210, 110] },
            { id: 'api', label: 'Photos API', sub: 'checks password', kind: 'service', at: [350, 220] }
          ],
          edges: [{ from: 'user', to: 'app' }, { from: 'app', to: 'api' }],
          flow: ['user>app', 'app>api']
        }
      },
      {
        stage: 'breaks',
        title: 'Full access, forever, everywhere',
        text: 'The app can now do <b>anything you can</b>, in every service that accepts that password, including your mail. If the app is breached, your password leaks. A second login step, called multi-factor authentication (MFA), cannot work, because the app logs in without you. <b>This is the problem:</b> a password gives all rights, for ever, and the only way to cancel one app is to change the password for all of them.',
        scene: {
          nodes: [
            { id: 'user', label: 'You', sub: 'cannot revoke', kind: 'person', at: [70, 0] },
            { id: 'app', label: 'Printing app', sub: 'breached', kind: 'client', at: [210, 110] },
            { id: 'api', label: 'Photos API', sub: 'full access', kind: 'service', at: [350, 220] },
            { id: 'mail', label: 'Mail API', sub: 'also opens!', kind: 'service', at: [70, 220] }
          ],
          edges: [{ from: 'user', to: 'app' }, { from: 'app', to: 'api' }, { from: 'app', to: 'mail' }],
          flow: [['app>api', 'app>mail']],
          err: ['app', 'mail'],
          badges: { app: ['password leaked', 'err'], mail: ['not intended', 'warn'] }
        }
      },
      {
        stage: 'fix',
        title: 'A trusted desk issues narrow tokens',
        text: 'The app sends you to the <b>authorization server</b>. You log in there (with a second factor), approve "read photos", and the app gets a <b>short-lived token</b> limited to that scope. The API checks the signature and the scope of the token. <b>This is the fix because</b> the app never sees your password, can do only what you approved, and can be cancelled alone. <b>Choose otherwise</b> for one web app with one database and no outside apps: a plain login with a session cookie is simpler and easy to cancel.',
        scene: {
          nodes: [
            { id: 'user', label: 'You', sub: 'log in + consent', kind: 'person', at: [70, 0] },
            { id: 'as', label: 'Auth server', sub: 'issues tokens', kind: 'policy', at: [350, 0] },
            { id: 'app', label: 'Printing app', sub: 'holds token', kind: 'client', at: [210, 110] },
            { id: 'api', label: 'Photos API', sub: 'checks token', kind: 'service', at: [350, 220] }
          ],
          edges: [{ from: 'user', to: 'as' }, { from: 'as', to: 'app' }, { from: 'app', to: 'api' }],
          flow: ['user>as', 'as>app', 'app>api'],
          ok: ['api', 'as'],
          badges: { app: ['photos:read · 10 min', 'ok'] }
        }
      }
    ],
    usedBy: ['"Sign in with Google" and "Sign in with Apple"', 'GitHub and Slack app integrations', 'Keycloak (open source)', 'Okta, Auth0, Microsoft Entra ID', 'Spring Security resource servers', 'Kubernetes API server OIDC login'],
    whenToUse: [
      'More than one app or service needs to know who the user is (single sign-on)',
      'Third-party or mobile apps call your APIs on a user\'s behalf',
      'Services call each other and each must check the caller, not trust the network'
    ],
    whenNot: [
      'One server-rendered app with one database: a plain session cookie is simpler and easy to revoke',
      'The real need is identity between programs at the network level (see <a href="zero-trust.html">Zero Trust Architecture</a>: mutual TLS and SPIFFE (a standard for giving each program an identity))',
      'Storing secrets or encryption keys: that is <a href="secrets-kms.html">Secrets &amp; Key Management</a>, not OAuth'
    ],
    glossary: [
      { term: 'Authentication / authorisation', def: 'Authentication proves who is calling. Authorisation decides what that caller may do.' },
      { term: 'Authorization server', def: 'The trusted service where users log in and that issues tokens. Often called the auth server or identity provider (IdP).' },
      { term: 'Client', def: 'In OAuth, the app that asks for a token. A <b>public</b> client (browser or mobile app) cannot keep a secret. A <b>confidential</b> client (a server) can.' },
      { term: 'Resource server', def: 'The API that holds the data and checks the token on each call.' },
      { term: 'Grant (flow)', def: 'One of the defined ways for a client to get a token. Authorization Code is for apps with a user. Client credentials is for programs with no user.' },
      { term: 'Access token', def: 'The pass an app sends to an API. It says which user, which app, which scopes, and until when. A "bearer" token works for whoever holds it.' },
      { term: 'ID token', def: 'An OpenID Connect JWT that tells the app who logged in. It is for the app. It is never used to call APIs.' },
      { term: 'Refresh token', def: 'A longer-lived credential the client uses to get new access tokens without asking the user to log in again.' },
      { term: 'Scope', def: 'A named piece of access that the user granted to the app, such as <code>orders:read</code>.' },
      { term: 'PKCE', def: 'Proof Key for Code Exchange. The app makes a one-time secret, sends only its hash at the start, and shows the secret at the end. A stolen authorization code is then useless to a thief.' },
      { term: 'JWT', def: 'JSON Web Token: three parts joined by dots (header, claims, signature), each encoded as base64url text. Anyone can read it. Only the issuer can sign it. It can be checked without a database lookup.' },
      { term: 'Claim', def: 'One field inside a token. <code>iss</code> = who issued it, <code>sub</code> = the user (subject), <code>aud</code> = which API it is for (audience), <code>exp</code> = when it expires.' },
      { term: 'JWKS', def: 'JSON Web Key Set: the public keys that an authorization server publishes so APIs can check its signatures. Each key has an ID, the <code>kid</code>.' },
      { term: 'RS256 / ES256 / HS256', def: 'Signature algorithms for JWTs. RS256 (RSA with SHA-256) and ES256 (elliptic curve with SHA-256) sign with a private key and verify with a public key. HS256 (HMAC with SHA-256) uses one shared secret for both. RSA (named after its inventors Rivest, Shamir and Adleman) is a public-key algorithm. HMAC (hash-based message authentication code) is a keyed hash. SHA stands for Secure Hash Algorithm.' },
      { term: 'Opaque token / introspection', def: 'An opaque token is a random string with no readable content. The API must ask the authorization server what it means. That call is named introspection.' },
      { term: 'BFF (backend for frontend)', def: 'A small server that belongs to one web app. It keeps the tokens and gives the browser only a session cookie.' },
      { term: 'SPA (single-page application)', def: 'A web app that runs as JavaScript in the browser.' },
      { term: 'SSO (single sign-on)', def: 'Log in once and be signed in to many apps.' },
      { term: 'RBAC / ABAC / ReBAC', def: 'Three ways to write permission rules. Role-based access control: "support may refund". Attribute-based: "support may refund up to €100 in their own region". Relationship-based: "anyone who can view the folder can view the files in it".' },
      { term: 'Policy engine', def: 'A component that answers "may subject S do action A on resource R?" from rules and data. Examples: Open Policy Agent (OPA), Cedar, OpenFGA.' },
      { term: 'XSS / CSRF', def: 'Two browser attacks. Cross-site scripting (XSS): the attacker gets their JavaScript to run in your page. Cross-site request forgery (CSRF): another site makes the browser of the user send a request the user did not intend.' }
    ]
  },

  requirements: {
    functional: [
      'Authenticate <b>once</b>, at the authorization server; apps never handle the user\'s password',
      '<b>Authorization Code + PKCE</b> for every client that acts for a user: web app, single-page app, mobile app, command-line interface (CLI) tool',
      '<b>Client credentials</b> for calls between programs with no user. The program proves itself with a private key or a mutual TLS (mTLS) certificate, not with a shared password',
      'Every resource server <b>validates the token itself</b>: signature, <code>iss</code>, <code>aud</code>, <code>exp</code>, allowed <code>alg</code>',
      '<b>Least privilege</b>: narrow scopes and audiences. When one service calls another, swap the token for a narrower one (token exchange, RFC 8693)',
      'Coarse checks at the edge, <b>fine-grained authorisation in the service</b> from one policy model'
    ],
    nonFunctional: [
      'Local token check in <b>under 1 ms</b> for 99% of requests (the 99th percentile, p99) with the JWKS keys cached (<em>rule of thumb</em>)',
      'A stolen access token is useful for at most its lifetime, also called its time to live (TTL): <b>5–15 min</b> (<em>rule of thumb</em>)',
      'Disabling a user stops new tokens at once, and old access tokens within one TTL',
      'The authorization server is at least as available as the login target of the product, its service level objective (SLO), because every sign-in depends on it',
      'Signing-key rotation with <b>zero downtime</b>: old and new keys overlap in the JWKS',
      'Every allow/deny is <b>auditable</b>: subject, action, resource, policy version'
    ],
    outOfScope: [
      '<b>Implicit</b> or <b>resource-owner password</b> grants in new apps: two old flows that RFC 9700, the OAuth security best current practice (BCP), tells you not to use',
      'Hours-long JWTs with no revocation story',
      'Access or refresh tokens in <code>localStorage</code>',
      'Using the <b>ID token</b> as an API access token',
      'Role checks hard-coded and copy-pasted through every service'
    ]
  },

  calculator: {
    intro: 'This models the load on the authorization server and the risk of a stolen token. There are two token styles. A <b>JWT</b> is checked by each API itself, so the authorization server is only called when a token is renewed (a <b>refresh</b>). An <b>opaque token</b> must be looked up at the authorization server on every API call (an <b>introspection</b> call). The <b>access-token lifetime</b> ties the two together: a shorter lifetime means a stolen token is useful for less time, and more refreshes. Compare the first two outputs. Try this: lower the lifetime from 10 to 5 minutes and watch refreshes double while the stolen-token window halves.',
    inputs: [
      { id: 'rps', label: 'API requests per second (all services)', help: 'Every one of these requests carries a token that must be checked.', min: 100, max: 1000000, value: 20000, log: true },
      { id: 'users', label: 'Users signed in at the same time', help: 'Each signed-in session renews its access token once per token lifetime.', min: 1000, max: 10000000, value: 200000, log: true },
      { id: 'ttl', label: 'Access-token lifetime', help: 'How long a token is valid. Shorter is safer if a token is stolen and means more refresh calls.', min: 1, max: 60, value: 10, unit: 'min' },
      { id: 'jwks', label: 'How long each API instance keeps the public keys (JWKS cache)', help: 'An API downloads the signing keys and reuses them for this long. Longer means fewer downloads and slower pickup of a new key.', min: 1, max: 60, value: 10, unit: 'min' },
      { id: 'pods', label: 'API instances that check tokens', help: 'Each running copy of an API keeps its own copy of the keys.', min: 1, max: 1000, value: 80, log: true },
      { id: 'intro', label: 'Time for one lookup at the authorization server (opaque tokens)', help: 'The round trip of one introspection call. It is added to every API request when tokens are opaque. Lower is better.', min: 1, max: 50, value: 8, unit: 'ms' }
    ],
    outputs: [
      { label: 'Token renewals per second at the authorization server', help: 'Signed-in sessions ÷ token lifetime. With JWTs this is nearly all the load the authorization server sees. Lower is better.', f: (v) => v.users / (v.ttl * 60) },
      { label: 'Lookups per second if tokens are opaque and not cached', help: 'One per API request. Compare with the line above: this is the price of being able to cancel a token at once.', f: (v) => v.rps },
      { label: 'Lookups in progress at any moment', help: 'Rate × time per lookup (Little\'s law). The authorization server must handle this many at once.', f: (v) => v.rps * v.intro / 1000 },
      { label: 'Key downloads per hour, all instances together', help: 'Each instance fetches the public keys again when its cache expires. A tiny load.', f: (v) => v.pods * 60 / v.jwks },
      { label: 'CPU used to check JWT signatures locally', help: 'About 30 microseconds per check with the RS256 algorithm (an estimate). The cost of not calling the authorization server.', fmt: 'raw', f: (v) => (v.rps * 30e-6).toFixed(v.rps * 30e-6 < 1 ? 2 : 1) + ' cores' },
      { label: 'Longest time a stolen JWT keeps working', help: 'Equal to the token lifetime, when there is no list of cancelled tokens. Lower is better.', fmt: 'raw', f: (v) => v.ttl + ' min' }
    ],
    note: '<b>How the numbers are worked out.</b> With <b>JWTs</b> the authorization server only sees <b>renewals</b> (sessions ÷ token lifetime) and a few key downloads, while every API check is a local signature check. With <b>opaque tokens</b> every API call becomes an <b>introspection call</b> (RFC 7662), unless you cache the answers, and a cache brings back a delay before a cancelled token stops working. Lookups in progress = rate × time per lookup. The signature cost is an <em>estimate</em> for 2048-bit RSA keys on one modern core; measure your own. <b>What to notice:</b> at the default values JWTs cause about 333 calls per second to the authorization server and opaque tokens cause 20,000. Halving the token lifetime halves the time a stolen token works and doubles the renewals.'
  },

  api: [
    { m: 'HTTP', p: 'GET /authorize', d: '<code>response_type=code</code>, <code>client_id</code>, exact <code>redirect_uri</code>, <code>scope=openid orders:read</code>, <code>state</code>, <code>nonce</code>, <code>code_challenge</code>, <code>code_challenge_method=S256</code>.' },
    { m: 'POST', p: '/token (authorization_code)', d: '<code>code</code>, <code>redirect_uri</code>, <code>code_verifier</code>, plus client authentication for confidential clients. Returns <code>access_token</code>, <code>id_token</code>, <code>refresh_token</code>, <code>expires_in</code>.' },
    { m: 'GET', p: '/.well-known/​openid-configuration', d: 'OIDC Discovery: one document that lists the <code>issuer</code>, <code>authorization_endpoint</code>, <code>token_endpoint</code>, <code>jwks_uri</code> and the supported signature algorithms. APIs read <code>jwks_uri</code> from here to find the public keys.' },
    { m: 'POST', p: '/introspect (RFC 7662)', d: 'For opaque tokens: the API identifies itself, sends the token and gets back <code>{active, sub, scope, aud, exp}</code>. <code>active: false</code> means the token was cancelled or has expired.' },
    { m: 'POST', p: '/token (token-exchange, RFC 8693)', d: '<code>grant_type=urn:ietf:params:<wbr>oauth:grant-type:<wbr>token-exchange</code>, <code>subject_token</code>, <code>audience=billing-api</code>. Returns a narrower token for the next hop, optionally with an <code>act</code> (actor) claim.' },
    { m: 'POLICY', p: 'authz.rego / policy.cedar', d: 'Permission rules kept as files with versions and code review: who may do which action on which resource, under which conditions. Tested automatically in the continuous integration (CI) pipeline, like code.' }
  ],
  dataModel: [
    { name: 'access_token (JWT claims)', store: 'Signed JWT (RFC 9068 profile)', fields: [['iss', 'issuer URL', 'pk'], ['sub', 'user or client id', 'idx'], ['aud', 'target API'], ['exp / iat / nbf', 'epoch seconds'], ['scope', 'space-separated'], ['client_id', 'string'], ['jti', 'unique id']], note: 'Header carries <code>alg</code> and <code>kid</code>. Keep claims small: they ride on every request.' },
    { name: 'oauth_client', store: 'Auth server DB', fields: [['client_id', 'string', 'pk'], ['type', 'public | confidential'], ['redirect_uris', 'exact strings'], ['grant_types', 'set'], ['auth_method', 'private_key_jwt | tls'], ['allowed_scopes', 'set']], note: 'Exact redirect URI matching is required by RFC 9700. No wildcards.' },
    { name: 'refresh_token', store: 'Auth server DB', fields: [['token_hash', 'sha256', 'pk'], ['family_id', 'uuid', 'idx'], ['user_id', 'uuid', 'idx'], ['client_id', 'string', 'fk'], ['expires_at', 'ts'], ['used_at', 'ts nullable']], note: 'Rotation: each use issues a new token in the same family. Reuse of a used token revokes the whole family.' },
    { name: 'relation_tuple', store: 'ReBAC store (OpenFGA / SpiceDB)', fields: [['object', 'doc:42', 'pk'], ['relation', 'viewer', 'pk'], ['subject', 'user:ana | group:eng#member', 'pk']], note: 'Zanzibar-style: "user:ana is viewer of doc:42". Checks walk these edges.' }
  ],

  architecture: {
    title: 'OAuth 2.0 + OIDC with a BFF, gateway and policy engine',
    nodes: [
      { id: 'user', label: 'Resource owner', sub: 'the human user', kind: 'person', wide: [90, 0], tall: [70, 0], tip: 'The person who owns the data and grants the app access. Logs in and consents only at the authorization server.' },
      { id: 'idp', label: 'Enterprise IdP', sub: 'SAML 2.0 / OIDC', kind: 'external', wide: [290, 0], tall: [210, 0], tip: 'The identity provider (IdP) of a customer company: Entra ID, Okta, or Active Directory Federation Services (ADFS). The authorization server passes the login on to it, so employees use their company single sign-on. This hand-over is called federation. It uses OIDC or the older Security Assertion Markup Language (SAML).' },
      { id: 'as', label: 'Auth server', sub: 'OAuth 2.0 + OIDC', kind: 'policy', wide: [490, 0], tall: [210, 105], tip: 'Keycloak, Okta, Auth0, Entra ID. Authenticates users, records consent, issues ID, access and refresh tokens, publishes discovery and JWKS.' },
      { id: 'jwks', label: 'JWKS', sub: 'public keys by kid', kind: 'cache', wide: [690, 0], tall: [350, 0], tip: 'The key document at jwks_uri. APIs cache it and pick the key by the kid in the token header. The private keys never leave the authorization server, or the hardware security module (HSM) or key management service (KMS) that guards them.' },
      { id: 'spa', label: 'Browser SPA', sub: 'public client', kind: 'client', wide: [90, 110], tall: [70, 105], tip: 'JavaScript cannot keep a secret. With a BFF it only holds an HttpOnly, SameSite session cookie, never a token.' },
      { id: 'bff', label: 'BFF', sub: 'cookie ↔ tokens', kind: 'edge', wide: [290, 110], tall: [70, 210], tip: 'Backend-for-frontend: a confidential OAuth client. Runs the code flow with PKCE, keeps tokens server-side, and attaches the access token to API calls.' },
      { id: 'batch', label: 'Billing job', sub: 'client credentials', kind: 'compute', wide: [890, 110], tall: [350, 315], tip: 'A backend with no user. Authenticates as itself (private_key_jwt or mTLS) and gets a token for a specific audience.' },
      { id: 'gw', label: 'API gateway', sub: 'verify JWT + scope', kind: 'edge', wide: [290, 220], tall: [350, 105], tip: 'Rejects bad tokens early (signature, iss, aud, exp) and enforces coarse scopes and rate limits. Never the only check.' },
      { id: 'api', label: 'Orders API', sub: 'resource server', kind: 'service', wide: [490, 220], tall: [210, 315], tip: 'Validates the token again (defence in depth) and asks the policy engine about the specific resource: may Ana cancel order 42?' },
      { id: 'pdp', label: 'Policy engine', sub: 'OPA · Cedar · FGA', kind: 'policy', wide: [690, 220], tall: [70, 315], tip: 'The policy decision point. It can use roles (RBAC), attributes (ABAC, with rule languages such as Rego or Cedar) or relationships (ReBAC, in Zanzibar-style systems such as OpenFGA and SpiceDB; FGA stands for fine-grained authorization). Often runs beside the service for decisions in under a millisecond.' },
      { id: 'db', label: 'Orders DB', sub: 'row-level security', kind: 'store', wide: [490, 330], tall: [210, 420], tip: 'The last line of defence: every query filters by tenant and owner, or Postgres row-level security (RLS) does it, keyed on a session variable set from the token.' },
      { id: 'inv', label: 'Billing API', sub: 'aud = billing-api', kind: 'service', wide: [690, 330], tall: [350, 420], tip: 'A downstream resource server. Accepts only tokens whose aud is billing-api, so a token minted for the Orders API is rejected here.' }
    ],
    edges: [
      { from: 'user', to: 'spa', bidi: true },
      { from: 'spa', to: 'bff', bidi: true, label: 'cookie' },
      { from: 'bff', to: 'as', bidi: true, label: 'code + PKCE' },
      { from: 'as', to: 'idp', bidi: true, dashed: true },
      { from: 'as', to: 'jwks' },
      { from: 'bff', to: 'gw', label: 'Bearer' },
      { from: 'gw', to: 'jwks', dashed: true },
      { from: 'gw', to: 'api' },
      { from: 'api', to: 'pdp' },
      { from: 'api', to: 'db' },
      { from: 'api', to: 'as', dashed: true },
      { from: 'api', to: 'inv' },
      { from: 'batch', to: 'as' },
      { from: 'batch', to: 'inv' }
    ]
  },

  scenarios: [
    {
      id: 'login', title: 'A user signs in (Authorization Code flow with PKCE)', tone: 'ok',
      steps: [
        { text: 'The user clicks <b>Sign in</b>. The backend of the web app (the BFF) creates three random values: a secret called <code>code_verifier</code>, and two check values called <code>state</code> and <code>nonce</code>. It hashes the secret: <code>code_challenge = BASE64URL(SHA256(verifier))</code>.', flow: ['user>spa', 'spa>bff'], badges: { bff: 'verifier kept' } },
        { text: 'The browser is sent to <code>/authorize</code> at the auth server with the <b>challenge</b> (the hash), never the secret. The user logs in there. Here the auth server passes the login on to the company identity provider, using SAML or OIDC. The app never sees a password.', status: 'correct', flow: ['bff>as', 'as>idp', 'idp>as'], badges: { idp: 'MFA ✓' } },
        { text: 'The auth server sends the browser back to the exact registered address (<code>redirect_uri</code>) with a one-time <b>code</b> and the same <code>state</code>. The BFF checks that <code>state</code> matches what it sent. This blocks cross-site request forgery (CSRF), where an attacker tries to plant their own login in the session of the user.', status: 'correct', flow: ['as>bff'], badges: { bff: 'code + state' } },
        { text: 'The BFF sends <code>code</code> + <code>code_verifier</code> (plus its own client credential) to <code>/token</code>, directly from server to server. The auth server hashes the verifier and compares it with the challenge it stored. A thief who saw only the code in the browser fails here, because they do not have the verifier. This is what PKCE is for.', status: 'correct', flow: ['bff>as', 'as>bff'], ok: ['as'], badges: { as: ['S256 match', 'ok'] }, tone: 'ok' },
        { text: 'The BFF checks the <b>ID token</b> (signature, issuer <code>iss</code>, audience <code>aud</code> = its own client ID, and the <code>nonce</code>). It keeps the tokens on the server and gives the browser only a session cookie marked <b>HttpOnly, Secure, SameSite</b>, which JavaScript cannot read.', status: 'correct', flow: ['bff>spa'], ok: ['bff'], badges: { spa: ['cookie only', 'ok'] }, tone: 'ok' },
        { text: '<b>Choose this flow for every app that a person uses:</b> web, single-page, mobile and command-line. <b>Choose client credentials</b> when there is no user. <b>Never choose</b> the old implicit or password flows for new work.', status: 'choose', nodes: ['bff', 'as'], ok: ['as'], badges: { as: ['code + PKCE', 'info'] } }
      ]
    },
    {
      id: 'call', title: 'An API call: check the token, then check the permission', tone: 'info',
      steps: [
        { text: 'The browser app calls <code>/orders/42/cancel</code> with its cookie. The BFF finds the session and adds the header <code>Authorization: Bearer &lt;access token&gt;</code>.', flow: ['spa>bff', 'bff>gw'] },
        { text: 'The gateway reads the key ID (<code>kid</code>) from the header of the JWT and checks the signature with the matching public key from its cached <b>JWKS</b>. It makes no call to the auth server. That is why JWT checks are fast.', status: 'correct', flow: ['gw>jwks'], badges: { jwks: 'cache hit' } },
        { text: 'A valid signature is not enough. The gateway also checks the issuer (<code>iss</code>); that the token is meant for this API (<code>aud</code> = orders-api); that it is not expired (<code>exp</code>, <code>nbf</code>, allowing a few seconds of clock difference); that the algorithm is on a fixed list (RS256 or ES256); and that it has the broad scope <code>orders:write</code>.', status: 'correct', nodes: ['gw'], ok: ['gw'], badges: { gw: ['valid · 0.1 ms', 'ok'] } },
        { text: 'The Orders API checks the token again, because it must not trust the network. Then it asks the <b>policy engine</b> the specific question: may user <code>ana</code> cancel order 42, which belongs to ana, is still open and is in tenant acme? A scope cannot answer that. Only the service knows the order.', status: 'correct', flow: ['gw>api', 'api>pdp'], badges: { pdp: ['allow', 'ok'] } },
        { text: 'The database query still filters by tenant (or Postgres <b>row-level security</b> does). So even a mistake in the policy cannot return rows of another customer.', status: 'correct', flow: ['api>db'], ok: ['db'], tone: 'ok' },
        { text: '<b>Use all three layers:</b> the gateway rejects bad tokens early, the service decides for each resource, and the data layer filters by tenant. <b>A check only at the gateway is the common mistake:</b> the gateway knows the token, but not who owns order 42.', status: 'choose', nodes: ['gw', 'api', 'db'], ok: ['api'], badges: { api: ['decides per resource', 'info'] } }
      ]
    },
    {
      id: 'm2m', title: 'A program calls an API: no user, or acting for a user', tone: 'info',
      steps: [
        { text: 'The nightly billing job has no user. It logs in <b>as itself</b> with <code>grant_type=client_credentials</code>. It proves who it is with a statement signed by its private key (<code>private_key_jwt</code>) or with a mutual TLS certificate, not with a shared password that could be copied.', status: 'correct', flow: ['batch>as', 'as>batch'], badges: { batch: 'aud=billing-api' } },
        { text: 'It calls the Billing API. The API accepts the token because the audience (<code>aud</code>) is billing-api and the client has the scope <code>billing:run</code>.', status: 'correct', flow: ['batch>inv'], ok: ['inv'] },
        { text: 'A different case: the Orders API must call Billing <b>for Ana</b>. The easy way is to pass on the token Ana came with. Billing rejects it, because its audience is orders-api. That rejection is right: otherwise any API that receives a token could use it at every other API.', status: 'problem', nodes: ['api', 'inv'], warn: ['inv'], badges: { inv: ['aud mismatch', 'warn'] }, tone: 'warn' },
        { text: '<b>The fix is token exchange (RFC 8693).</b> Orders sends the token of Ana to the auth server as <code>subject_token</code> and asks for <code>audience=billing-api</code>. It gets a new, narrower token that says <code>sub=ana</code> (the user) and <code>act={sub: orders-api}</code> (who is acting for her).', status: 'fix', flow: ['api>as', 'as>api'], badges: { as: 'exchange' } },
        { text: 'Billing now sees <b>who the user is and which service is acting</b>. It can apply its own rules, and the audit log shows the whole chain.', status: 'correct', flow: ['api>inv'], ok: ['inv'], tone: 'ok' },
        { text: '<b>Choose client credentials</b> when a program acts for itself. <b>Choose token exchange</b> when a service acts for a user at another service. <b>Never pass one token along a chain of services:</b> one token that every API accepts is as dangerous as a password.', status: 'choose', nodes: ['batch', 'api', 'inv'], ok: ['inv'], badges: { inv: ['one audience per API', 'info'] } }
      ]
    },
    {
      id: 'rotate', title: 'Changing the signing key without breaking 20,000 requests per second', tone: 'warn',
      steps: [
        { text: 'The security policy says the signing key must be replaced regularly (rotated). The auth server <b>first publishes the new public key in the JWKS</b>, while it still signs with the old one. Now every API can learn key B before any token uses it.', status: 'correct', flow: ['as>jwks'], badges: { jwks: 'kid A + kid B' } },
        { text: 'It waits at least as long as the APIs cache the keys, then starts signing with key B. A gateway sees an <b>unknown key ID</b> only if its cached copy is older than that waiting time. Without the waiting time, every API would reject the new tokens.', status: 'problem', nodes: ['gw', 'jwks'], warn: ['gw'], badges: { gw: ['kid B?', 'warn'] }, tone: 'warn' },
        { text: 'When a validator meets an unknown key ID, it downloads the JWKS again: <b>once, with a rate limit, and with all waiting requests sharing that one download</b> (single-flight). Without this, 80 instances × thousands of requests would all hit the auth server at the same moment.', status: 'fix', flow: ['gw>jwks'], badges: { jwks: 'refetch ×1' } },
        { text: 'Key A stays in the JWKS until every token signed with it has expired (one access-token lifetime). Then it is removed. No request failed.', status: 'correct', nodes: ['jwks', 'gw', 'api'], ok: ['gw', 'api'], badges: { jwks: ['kid B only', 'ok'] }, tone: 'ok' },
        { text: '<b>Always rotate in this order:</b> publish the new key, wait one cache period, sign with it, wait one token lifetime, remove the old key. <b>The wrong way</b> is to swap the key in one step: every API then rejects every new token until its cache expires.', status: 'choose', nodes: ['as', 'jwks'], ok: ['jwks'], badges: { jwks: ['publish, wait, switch', 'info'] } }
      ]
    },
    {
      id: 'stolen', title: 'A token is stolen and the user is disabled', tone: 'err',
      steps: [
        { text: 'A web page kept its tokens in <code>localStorage</code>, a browser store that any JavaScript on the page can read. An attacker gets their own script to run on the page (cross-site scripting, XSS) and it sends the access token and the refresh token to the attacker.', status: 'problem', nodes: ['spa'], err: ['spa'], badges: { spa: ['tokens stolen', 'err'] }, tone: 'err' },
        { text: 'The admin disables the account at the auth server. But the gateway checks <b>JWTs by itself</b> and never asks the auth server. So the stolen access token keeps working until it expires (<code>exp</code>). This is the price of fast local checks.', status: 'problem', flow: ['gw>api'], err: ['gw'], badges: { gw: ['still valid', 'err'] }, tone: 'err' },
        { text: 'The attacker tries the stolen <b>refresh token</b>. Refresh tokens are replaced at every use (rotation), and this one was already used by the real app. The auth server sees a used token come back, treats it as theft, and cancels the whole chain of tokens. No new access tokens for anyone holding that chain.', status: 'correct', flow: ['bff>as'], ok: ['as'], badges: { as: ['family revoked', 'ok'] }, tone: 'warn' },
        { text: 'So the damage is limited to one access-token lifetime (5–15 min). For high-risk APIs that is too long. There, add <b>introspection</b> (ask the auth server on each call), or a short list of cancelled token IDs or users, or bind the token to a key of the client with <b>DPoP</b> (Demonstrating Proof of Possession) or mutual TLS, so that a copied token is useless. Each of these costs extra calls or complexity.', status: 'tradeoff', nodes: ['gw', 'as'], warn: ['gw'], tone: 'warn' },
        { text: '<b>The fix for the root cause:</b> a <b>BFF</b>, so that tokens never reach JavaScript at all, plus a strict Content Security Policy that limits which scripts may run.', status: 'fix', nodes: ['bff', 'spa'], ok: ['bff', 'spa'], badges: { bff: ['tokens server-side', 'ok'] }, tone: 'ok' },
        { text: '<b>Choose short JWTs (5–15 min) with refresh-token rotation</b> for most APIs. <b>Choose opaque tokens or introspection</b> for payments and admin functions, where a token must stop working at once. <b>Never keep tokens in localStorage.</b>', status: 'choose', nodes: ['bff', 'gw', 'as'], ok: ['bff'], badges: { gw: ['short tokens', 'info'] } }
      ]
    },
    {
      id: 'choose', title: 'So which do you choose?', tone: 'info',
      steps: [
        { text: 'Three questions decide the design: <b>is a person involved? How fast must a cancelled token stop working? How detailed are the permission rules?</b>', status: 'choose', nodes: ['as'], badges: { as: ['3 questions', 'info'] } },
        { text: '<b>A person uses the app:</b> Authorization Code + PKCE. For a browser app, add a BFF so that the browser holds only a cookie.', status: 'correct', flow: ['user>spa', 'spa>bff', 'bff>as'], ok: ['bff', 'as'], badges: { bff: ['code + PKCE', 'ok'] }, tone: 'ok' },
        { text: '<b>No person, a program calls an API:</b> client credentials, proven with a private key or mutual TLS. If it acts for a user at another service, use token exchange.', status: 'correct', flow: ['batch>as', 'batch>inv'], ok: ['batch', 'inv'], badges: { batch: ['client credentials', 'ok'] }, tone: 'ok' },
        { text: '<b>Token format:</b> JWTs that live 5–15 minutes for most APIs, because they are checked locally and fast. Opaque tokens with introspection for the few APIs where a cancelled token must stop at once, and you accept a call to the auth server on every request.', status: 'tradeoff', flow: ['gw>jwks'], ok: ['gw'], badges: { gw: ['JWT by default', 'info'] } },
        { text: '<b>Permission rules:</b> roles (RBAC) for admin screens and internal tools. Attributes (ABAC) when rules depend on owner, region, amount or time. Relationships (ReBAC) for sharing, folders and teams. Whichever you pick, enforce it in the service and back it with a filter in the database.', status: 'correct', flow: ['api>pdp', 'api>db'], ok: ['pdp', 'db'], badges: { pdp: ['in the service', 'ok'] }, tone: 'ok' },
        { text: '<b>Never:</b> the implicit or password flows; tokens in <code>localStorage</code>; JWTs that live for hours with no way to cancel them; the ID token used to call an API; a missing audience check; or a permission check only at the gateway.', status: 'wrong', nodes: ['spa', 'gw'], err: ['spa'], badges: { spa: ['no tokens in the browser', 'err'] }, tone: 'err' }
      ]
    }
  ],

  knobs: {
    intro: 'You are designing sign-in and access for one application. Choose what kind of app it is, how it gets its token (the <b>grant</b>), what the token looks like, how permission rules are written, and how long a token lives. Then read the request path, the meters and the verdict. A long green bar is good and a short red bar is bad. Some combinations are simply wrong, and the verdict says so. The scores are illustrative judgements based on RFC 9700, not measurements.',
    diagram: null,
    meterHelp: {
      'Security': 'How well this combination protects passwords and tokens. A longer bar is better.',
      'User experience': 'How smooth sign-in is for the person. A longer bar is better.',
      'Validation latency': 'Time an API needs to check one token. A longer bar means a faster check.',
      'Revocation speed': 'How quickly a cancelled token or a disabled user really loses access. A longer bar means sooner.',
      'Auth-server load': 'How often the authorization server is called. A longer bar means less load.',
      'Policy expressiveness': 'How detailed the permission rules can be. A longer bar means finer rules are possible.'
    },
    controls: [
      { id: 'client', label: 'What kind of app is asking', hint: 'The main question is whether a person is involved and whether the app can keep a secret.', type: 'seg', value: 'spa', options: [
        { v: 'spa', l: 'Browser SPA (+BFF)', hint: 'A single-page app in the browser with a small backend (BFF) that holds the tokens. The browser gets only a cookie. Needs that extra server.' }, { v: 'mobile', l: 'Mobile app', hint: 'An app on a phone. It cannot hide a secret, because anyone can take the app apart. It keeps its tokens on the device.' }, { v: 'web', l: 'Server web app', hint: 'Pages are built on a server. The server can keep a secret and the tokens.' }, { v: 'svc', l: 'Backend service', hint: 'A program with no person, such as a nightly job. It can keep a secret. There is nobody to send to a login page.' }] },
      { id: 'grant', label: 'How the app gets its token (grant type)', hint: 'OAuth defines several flows. The right one depends on the kind of app.', type: 'seg', value: 'pkce', options: [
        { v: 'pkce', l: 'Auth code + PKCE', hint: 'The user logs in at the authorization server and the app receives a one-time code, protected by a one-time secret (PKCE). The standard for every app with a user. Needs a redirect through the browser.' }, { v: 'cc', l: 'Client credentials', hint: 'The program logs in as itself with its own key. Right for programs with no user. It cannot log a person in.' }, { v: 'implicit', l: 'Implicit (legacy)', hint: 'Old browser flow: the token comes back in the page address, where it leaks into history and logs. Do not use.' }, { v: 'password', l: 'Password (legacy)', hint: 'The user types the password into the app, and the app sends it on. This is the problem OAuth was made to remove. Do not use.' }] },
      { id: 'format', label: 'What the access token looks like', hint: 'Can the API check the token alone, or must it ask the authorization server?', type: 'seg', value: 'jwt', options: [
        { v: 'jwt', l: 'JWT (local verify)', hint: 'Signed JSON that the API checks by itself in microseconds. Fast, and no load on the authorization server. It cannot be cancelled before it expires.' }, { v: 'opaque', l: 'Opaque + introspection', hint: 'A random string. The API asks the authorization server on every call. Cancelling works at once. Every request pays an extra network call.' }] },
      { id: 'model', label: 'How permission rules are written', hint: 'After the token is valid, a rule decides whether this user may do this action on this item.', type: 'seg', value: 'rbac', options: [
        { v: 'rbac', l: 'RBAC (roles)', hint: 'Role-based access control: users get roles and roles get permissions. Easy to understand and audit. Cannot express "only their own orders" without inventing many roles.' }, { v: 'abac', l: 'ABAC (attributes)', hint: 'Attribute-based access control: rules over facts such as owner, region, amount and time. Fine-grained. The rules need testing like code.' }, { v: 'rebac', l: 'ReBAC (relationships)', hint: 'Relationship-based access control: permissions follow links such as "member of team" and "team owns folder". Best for sharing. Needs its own data store to run.' }] },
      { id: 'ttl', label: 'How long an access token is valid', hint: 'Shorter means a stolen token is useful for less time, and more refresh calls. 5 to 15 minutes is the usual range for JWTs.', type: 'range', min: 1, max: 60, step: 1, value: 10, unit: 'min' }
    ],
    evaluate(s) {
      const c01 = (x) => Math.max(0, Math.min(1, x));
      const user = s.client !== 'svc';
      const mismatch = (s.grant === 'cc' && user) || (s.grant !== 'cc' && !user);
      const legacy = s.grant === 'implicit' || s.grant === 'password';
      const jwt = s.format === 'jwt';
      // security: grant, client fit, ttl exposure
      let sec = { pkce: 0.9, cc: 0.85, implicit: 0.2, password: 0.15 }[s.grant];
      if (mismatch) sec = Math.min(sec, 0.2);
      if (s.client === 'mobile' && s.grant === 'pkce') sec -= 0.05;
      if (!jwt) sec += 0.05;
      sec -= jwt ? (s.ttl - 5) / 120 : 0;
      const ux = !user ? 0.9 : { pkce: 0.8, cc: 0.1, implicit: 0.65, password: 0.6 }[s.grant] - (s.ttl < 3 ? 0.1 : 0);
      const refreshPerSessHr = 60 / s.ttl;
      const asLoad = jwt ? c01(1 - refreshPerSessHr / 70) : 0.2;
      const revoke = jwt ? c01(1 - s.ttl / 45) : 0.92;
      const expr = { rbac: 0.4, abac: 0.8, rebac: 0.85 }[s.model];
      const metrics = [
        { k: 'Security', v: sec >= 0.75 ? 'strong' : sec >= 0.5 ? 'adequate' : sec >= 0.3 ? 'weak' : 'unsafe', s: c01(sec), hint: legacy ? 'deprecated grant' : mismatch ? 'grant does not fit client' : 'PKCE / BCP aligned' },
        { k: 'User experience', v: !user ? 'no user involved' : s.grant === 'pkce' ? 'redirect once, then SSO' : s.grant === 'password' ? 'own form, no SSO/MFA' : s.grant === 'cc' ? 'cannot log a user in' : 'redirect, frequent re-auth', s: c01(ux) },
        { k: 'Validation latency', v: jwt ? '≈ 0.05 ms local verify' : '+ 5–10 ms introspection', s: jwt ? 0.95 : 0.45, hint: jwt ? 'JWKS cached' : 'per request, unless cached' },
        { k: 'Revocation speed', v: jwt ? '≤ ' + s.ttl + ' min (token TTL)' : 'next call (seconds)', s: revoke },
        { k: 'Auth-server load', v: jwt ? SD.fmt.num(refreshPerSessHr) + ' refresh/session/h' : '1 call per API request', s: asLoad },
        { k: 'Policy expressiveness', v: { rbac: 'roles only; explodes', abac: 'attributes + context', rebac: 'sharing graphs, nesting' }[s.model], s: expr }
      ];
      const notes = [];
      if (s.grant === 'implicit') notes.push('<b>Implicit</b> returns the access token in the URL fragment: it leaks via history, logs and Referer, cannot be sender-bound, and cannot use PKCE. RFC 9700 says clients <b>should not</b> use it; the OAuth 2.1 draft removes it.');
      if (s.grant === 'password') notes.push('<b>Password grant</b> hands the user\'s password to the app. It breaks MFA, passkeys and federated SSO, and trains users to type passwords into apps. RFC 9700 says it <b>must not</b> be used.');
      if (s.grant === 'cc' && user) notes.push('Client credentials has <b>no user</b> in it. A public client (SPA, mobile) cannot keep the client secret, so anyone could extract it and mint tokens.');
      if (s.grant !== 'cc' && !user) notes.push('A backend job has no browser and no user to redirect. Use <b>client credentials</b>; if it acts for a user, use <b>token exchange</b> (RFC 8693).');
      if (s.client === 'spa' && s.grant === 'pkce') notes.push('With a <b>BFF</b>, the browser holds only an HttpOnly cookie. A pure SPA with PKCE is allowed, but its tokens are readable by any XSS on the page.');
      if (s.client === 'mobile' && s.grant === 'pkce') notes.push('Mobile: use the system browser (ASWebAuthenticationSession / Custom Tabs, RFC 8252), not an embedded WebView; prefer claimed https redirect URIs.');
      if (!jwt) notes.push('Opaque tokens give instant revocation but put the auth server on <b>every request path</b>. Caching introspection results for N seconds brings back an N-second revocation delay.');
      if (jwt && s.ttl > 30) notes.push('A ' + s.ttl + '-minute JWT is a ' + s.ttl + '-minute window for a stolen copy. Keep 5–15 min and lean on silent refresh.');
      if (s.model === 'rbac') notes.push('RBAC is easy to audit, but rules like "owner may edit, only in their region, before shipping" become roles like <code>editor_eu_unshipped</code>: <b>role explosion</b>.');
      if (s.model === 'rebac') notes.push('ReBAC (Zanzibar, OpenFGA, SpiceDB) stores tuples like <code>doc:42#viewer@user:ana</code>; great for sharing and folders, but it is a new, consistency-sensitive service to run.');
      let verdict;
      if (s.grant === 'password') verdict = '❌ <b>Bad for every system: the app handles the password of the user.</b> The OAuth 2.0 Security Best Current Practice (RFC 9700) forbids the password grant. <b>To fix it:</b> choose "Auth code + PKCE".';
      else if (s.grant === 'implicit') verdict = '❌ <b>Bad for every system: the implicit grant is deprecated.</b> The token travels in the page address and leaks. <b>To fix it:</b> choose "Auth code + PKCE".';
      else if (mismatch) verdict = '❌ <b>Wrong: the grant does not fit the app.</b> ' + (user ? 'Client credentials has no user in it, and this kind of app has a person to log in.' : 'A backend service has no person to send to a login page.') + ' <b>To fix it:</b> ' + (user ? 'choose "Auth code + PKCE".' : 'choose "Client credentials".');
      else if (jwt && s.ttl > 30) verdict = '⚠ <b>Right flow, risky token lifetime.</b> A stolen JWT keeps working for up to ' + s.ttl + ' minutes and cannot be cancelled. <b>To fix it:</b> shorten the lifetime to 5–15 minutes, or switch sensitive APIs to "Opaque + introspection".';
      else if (!jwt && s.ttl <= 15) verdict = '👍 <b>Good for high-risk or low-traffic APIs</b> such as payments and admin. Safe, and a cancelled token stops at the next call. The cost: one call to the authorization server on every request. For high-traffic APIs, JWTs are the better choice.';
      else if (s.client === 'spa' && s.model !== 'rbac') verdict = '✅ <b>Good: current best practice for a browser app.</b> A BFF with the code flow and PKCE, short JWTs, and fine-grained rules checked inside the service.';
      else verdict = '✅ <b>Good, a sound design.</b> One thing to check: look at the "Policy expressiveness" meter. Roles are enough for admin tools; rules about owners, regions or sharing need ABAC or ReBAC.';
      const grantSub = { pkce: 'code + PKCE (S256)', cc: 'client_credentials', implicit: 'implicit: token in URL', password: 'password grant' }[s.grant];
      const labels = {
        as: { label: 'Auth server', sub: grantSub },
        gw: { label: 'API gateway', sub: jwt ? 'verify JWT (JWKS)' : 'introspect (RFC 7662)' },
        pdp: { label: 'Policy engine', sub: { rbac: 'roles → permissions', abac: 'OPA / Cedar rules', rebac: 'Zanzibar tuples' }[s.model] },
        spa: { label: { spa: 'Browser SPA', mobile: 'Mobile app', web: 'Browser', svc: 'Browser' }[s.client], sub: { spa: 'cookie only', mobile: 'public client', web: 'session cookie', svc: 'not used' }[s.client] },
        bff: { label: s.client === 'web' ? 'Web app server' : 'BFF', sub: s.client === 'web' ? 'confidential client' : 'cookie ↔ tokens' }
      };
      let flow;
      if (!user) flow = ['batch>as', 'as>batch', 'batch>inv'];
      else if (s.client === 'mobile') flow = ['user>spa', 'spa>as', 'as>spa', 'spa>gw', jwt ? 'gw>jwks' : 'gw>as', 'gw>api', 'api>pdp'];
      else flow = ['user>spa', 'spa>bff', 'bff>as', 'bff>gw', jwt ? 'gw>jwks' : 'gw>as', 'gw>api', 'api>pdp'];
      const hide = [];
      if (s.client === 'mobile') hide.push('bff');
      const err = [], warn = [], ok = [];
      if (legacy || mismatch) err.push(user ? 'spa' : 'batch', 'as');
      else ok.push('api');
      if (jwt && s.ttl > 30) warn.push('gw');
      if (!jwt) warn.push('as');
      return {
        metrics, verdict, notes: notes.slice(0, 4), labels, flow, hide, err, warn, ok,
        hot: user ? ['as'] : ['batch'],
        badges: { gw: [jwt ? 'local · ' + s.ttl + ' min' : 'introspect', jwt && s.ttl > 30 ? 'warn' : 'info'], pdp: [s.model.toUpperCase(), 'info'] }
      };
    }
  },

  widget: {
    title: 'PKCE flow, JWT validator and RBAC vs ABAC',
    caption: 'Three tabs, each a real mechanism that runs in your browser. <b>① Sign-in flow:</b> press <b>Next step</b> seven times and watch what each party sends. Then press the attacker button: the stolen code is refused, which is the right result and the reason PKCE exists. <b>② Token checker:</b> a real signed token (a JWT) and the six checks an API must make. Click each kind of bad token and see which check fails; every rejection there is correct. <b>③ Permission rules:</b> pick a user, an order, an action and a time. The left card decides by role only (RBAC), the right card by rules over facts (ABAC). Where they disagree, the text below says which answer is right and why.'
  },

  realWorld: {
    intro: 'Identity is built on open standards plus a few published production systems. Here is the path from the original OAuth framework to today\'s best practice.',
    timeline: [
      { when: 'Oct 2012', who: 'IETF', title: 'OAuth 2.0 framework (RFC 6749)', text: 'Defines the four roles and four grants: authorization code, implicit, resource owner password credentials and client credentials. It replaced OAuth 1.0 (RFC 5849).', src: 0 },
      { when: 'Feb 2014', who: 'OpenID Foundation', title: 'OpenID Connect Core 1.0', text: 'Adds authentication on top of OAuth 2.0: the <b>ID token</b> (a JWT about the login), <code>nonce</code>, the UserInfo endpoint, and with the Discovery spec, <code>.well-known/openid-configuration</code> and JWKS.', src: 1 },
      { when: 'May / Sep 2015', who: 'IETF', title: 'JWT (RFC 7519) and PKCE (RFC 7636)', text: 'JWT standardises compact, URL-safe signed claims. PKCE, designed first for mobile apps, binds the authorization code to a one-time <code>code_verifier</code> so an intercepted code is useless.', src: 2 },
      { when: '2019', who: 'Google', title: 'Zanzibar paper (USENIX ATC)', text: 'One authorisation system for Calendar, Cloud, Drive, Maps, Photos and YouTube. The paper reports <b>trillions of ACLs</b>, <b>millions of checks per second</b>, p95 latency <b>under 10 ms</b> and availability <b>above 99.999%</b> over three years.', src: 4 },
      { when: 'Feb 2021', who: 'CNCF', title: 'Open Policy Agent graduates', text: 'OPA, a general-purpose policy engine with the Rego language, became a CNCF graduated project, a sign that "policy as code" outside the application was mainstream.', src: 5 },
      { when: '2021', who: 'Netflix', title: 'Edge authentication and Passport', text: 'Netflix moved token handling to the edge. The edge validates the many client token types and passes an <b>integrity-protected, token-agnostic identity object</b> ("Passport") to internal services, so tokens do not travel deep into the system.', src: 6 },
      { when: 'Apr 2021', who: 'Airbnb', title: 'Himeji, a Zanzibar-style service', text: 'Airbnb described Himeji, a central authorisation system based on Zanzibar and called from its data layer, as the single source of truth for permission checks.', src: 7 },
      { when: 'May 2023', who: 'AWS', title: 'Cedar open-sourced', text: 'AWS open-sourced the Cedar policy language and engine under Apache 2.0. It is the language of Amazon Verified Permissions and is designed for analysable, fast authorisation policies.', src: 8 },
      { when: 'Jan 2025', who: 'IETF', title: 'OAuth 2.0 Security BCP (RFC 9700)', text: 'Requires PKCE (or equivalent) for code flows, exact redirect URI matching, says the implicit grant should not be used and the password grant must not be used, and recommends sender-constrained and rotated refresh tokens.', src: 9 },
      { when: '2025–26', who: 'IETF', title: 'OAuth 2.1 (Internet-Draft)', text: 'Consolidates OAuth 2.0 and the BCP: PKCE for all code flows, no implicit or password grant, no bearer tokens in query strings. Still a draft, not yet an RFC.', src: 10 }
    ],
    lessons: [
      'OAuth is <b>delegation</b>; use OIDC when you need <b>login</b>. Never treat an access token as proof of who logged in.',
      'One flow for every user-facing client: <b>Authorization Code + PKCE</b>. Keep browser tokens server-side with a BFF.',
      'Validate tokens <b>locally and fully</b> (kid, alg allow-list, iss, aud, exp), keep them short, and design revocation explicitly.',
      'Separate authorisation <b>policy</b> from code: Rego, Cedar or Zanzibar-style tuples, and choose the model by how your sharing rules really look.'
    ],
    sources: [
      { title: 'RFC 6749: The OAuth 2.0 Authorization Framework', url: 'https://www.rfc-editor.org/info/rfc6749', pub: 'IETF, Oct 2012' },
      { title: 'OpenID Connect Core 1.0', url: 'https://openid.net/specs/openid-connect-core-1_0.html', pub: 'OpenID Foundation' },
      { title: 'RFC 7519: JSON Web Token (JWT)', url: 'https://www.rfc-editor.org/info/rfc7519', pub: 'IETF, May 2015' },
      { title: 'RFC 7636: Proof Key for Code Exchange by OAuth Public Clients', url: 'https://www.rfc-editor.org/rfc/rfc7636', pub: 'IETF, Sep 2015' },
      { title: 'Zanzibar: Google\'s Consistent, Global Authorization System', url: 'https://www.usenix.org/conference/atc19/presentation/pang', pub: 'USENIX ATC 2019' },
      { title: 'Cloud Native Computing Foundation announces Open Policy Agent graduation', url: 'https://www.cncf.io/announcements/2021/02/04/cloud-native-computing-foundation-announces-open-policy-agent-graduation/', pub: 'CNCF, Feb 2021' },
      { title: 'Edge Authentication and Token-Agnostic Identity Propagation', url: 'https://netflixtechblog.com/edge-authentication-and-token-agnostic-identity-propagation-514e47e0b602', pub: 'Netflix Technology Blog, 2021' },
      { title: 'Himeji: A Scalable Centralized System for Authorization at Airbnb', url: 'https://medium.com/airbnb-engineering/himeji-a-scalable-centralized-system-for-authorization-at-airbnb-341664924574', pub: 'Airbnb Engineering, 2021' },
      { title: 'Introducing Cedar, an open-source language for access control', url: 'https://aws.amazon.com/about-aws/whats-new/2023/05/cedar-open-source-language-access-control', pub: 'AWS, May 2023' },
      { title: 'RFC 9700: Best Current Practice for OAuth 2.0 Security', url: 'https://www.rfc-editor.org/rfc/rfc9700.html', pub: 'IETF, Jan 2025' },
      { title: 'The OAuth 2.1 Authorization Framework (draft-ietf-oauth-v2-1)', url: 'https://datatracker.ietf.org/doc/draft-ietf-oauth-v2-1/', pub: 'IETF OAuth WG, Internet-Draft' }
    ]
  },

  tradeoffs: {
    headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
    rows: [
      ['Access-token format', '<b>JWT</b>: checked locally, no call to the authorization server, cannot be cancelled before it expires (<code>exp</code>)', '<b>Opaque + introspection</b>: cancelled at once, but the authorization server is called on every request', 'JWT with a 5–15 minute lifetime by default. Opaque (or JWT plus introspection) for payments, admin and other high-risk APIs.'],
      ['Tokens for browser apps', '<b>The single-page app holds the tokens</b> (PKCE, in memory): simple, no server', '<b>Backend for frontend (BFF)</b>: tokens stay on the server, the browser has an HttpOnly cookie', 'A BFF for anything that handles personal or financial data. Tokens in the browser only for low-risk apps with a strict Content Security Policy (CSP).'],
      ['Authorisation model', '<b>RBAC</b> (role-based): roles map to permissions; easy to audit', '<b>ABAC / ReBAC</b> (attribute-based / relationship-based): fine-grained', 'RBAC for admin consoles and internal tools. ABAC for rules that depend on context (region, time, risk). ReBAC for sharing, folders and organisations.'],
      ['Where to enforce', '<b>Gateway</b>: one place, coarse (valid token, scope)', '<b>Service + data layer</b>: knows the resource, its owner and its tenant', 'Both. Check the token and the broad scope at the edge, decide per resource in the service, and back it with tenant filters or row-level security (RLS).'],
      ['Enterprise single sign-on (SSO)', '<b>SAML 2.0</b> (Security Assertion Markup Language): signed XML statements posted through the browser; long established in large companies', '<b>OpenID Connect (OIDC)</b>: JSON and JWTs; works for browser apps, mobile apps and APIs', 'Speak SAML to the identity providers of customers where they require it, but issue OIDC and OAuth tokens inside your own platform.'],
      ['Build or buy the auth server', '<b>Run it yourself</b> (Keycloak): control, you choose where data is stored, you carry the operations work', '<b>Hosted service</b> (Okta, Auth0, Entra ID): quick to start, certified, priced per user', 'Never write your own token server. Choose by where data must be stored, cost per monthly active user (MAU), and how much company SSO your customers need.']
    ]
  },
  failures: [
    { f: 'Algorithm confusion, or <code>alg: none</code> accepted', detect: 'Security tests that send unsigned tokens, or tokens signed with HS256 using the public RSA key as the shared secret', fix: 'A fixed list of allowed algorithms per issuer. Take the key from the JWKS by its key ID and check its type. Use a maintained library (RFC 8725, the JWT best current practice).' },
    { f: 'Missing audience (<code>aud</code>) check: a token for API A is replayed to API B', detect: 'Security test; audit logs that show tokens from unexpected clients', fix: 'Every API requires its own audience. Use token exchange to create a separate token for each hop.' },
    { f: 'Tokens stolen from <code>localStorage</code> by cross-site scripting (XSS)', detect: 'Alerts for a reused refresh token; logins from new devices or unfamiliar networks', fix: 'A BFF with HttpOnly cookies, a strict Content Security Policy, refresh-token rotation with reuse detection, and tokens bound to the client (DPoP, mutual TLS).' },
    { f: 'Key rotation breaks every API (unknown <code>kid</code>)', detect: 'A jump in 401 responses right after the rotation', fix: 'Publish the new key at least one JWKS cache period before using it. On an unknown key ID, download the keys once and share the result. Keep the old key for one token lifetime.' },
    { f: 'Authorization server outage', detect: 'Error rate of logins and refreshes; automated test logins', fix: 'Run it in several availability zones, as a system everything depends on (tier 0). JWT checks keep working from cached keys. APIs that use introspection need a fallback plan.' },
    { f: '<b>Role explosion</b> and forgotten permissions', detect: 'Hundreds of roles, users with dozens of roles, failed access reviews', fix: 'Move rules that depend on context into ABAC policy or relationships. Review access regularly. Use roles for job functions and attributes for conditions.' },
    { f: 'Open redirect or code injection on the callback', detect: 'Unexpected redirect_uri values in the logs of the authorization server', fix: 'Exact matching of the redirect address, PKCE, checks of <code>state</code> and <code>nonce</code>, and the issuer (<code>iss</code>) in the response (RFC 9207).' }
  ],

  interview: [
    { q: 'What is the difference between authentication and authorisation, and between OAuth 2.0 and OpenID Connect?', a: '<p><b>Authentication</b> proves who you are; <b>authorisation</b> decides what you may do. OAuth 2.0 (Request for Comments (RFC) 6749, the standard document) is a <b>delegated authorisation</b> framework: it gives a client (an app) an access token to call an API for a user. It says nothing standard about who the user is.</p><p><b>OpenID Connect (OIDC)</b> is an identity layer on top. The <code>openid</code> scope makes the server also return an <b>ID token</b>: a signed JSON Web Token (JWT) with <code>sub</code>, <code>iss</code>, <code>aud</code>, <code>nonce</code>, <code>auth_time</code>, plus a UserInfo endpoint and discovery.</p>', fu: 'Why is "log in with an OAuth access token" dangerous? (An access token meant for another API can be replayed to your app, which then acts on a token it should not trust: the confused-deputy problem.)', lvl: 'core' },
    { q: 'Walk me through the Authorization Code flow with PKCE. What exactly does PKCE protect against?', a: '<p>PKCE stands for Proof Key for Code Exchange.</p><ul><li>The client (the app) makes a random secret, the <code>code_verifier</code> (43–128 characters). It sends only its hash, <code>code_challenge = BASE64URL(SHA256(verifier))</code>, with the <code>/authorize</code> request, plus the check values <code>state</code> and <code>nonce</code>.</li><li>The user logs in and approves at the authorization server, which redirects back to the exact registered <code>redirect_uri</code> with a short-lived code.</li><li>The client posts the code and the <b>verifier</b> to <code>/token</code>. The server hashes the verifier again and compares it with the challenge.</li></ul><p>PKCE defeats <b>interception and injection of the authorization code</b>. An attacker who steals the code (a malicious app registered for the same custom address scheme, logs, the Referer header) does not have the verifier. The OAuth security best current practice, Request for Comments (RFC) 9700, asks for PKCE in all clients, including confidential ones (servers that can keep a secret).</p>', lvl: 'core' },
    { q: 'Why are the implicit and password grants deprecated?', a: '<p><b>Implicit</b> returns the access token in the fragment of the page address (the part after #). There it leaks through browser history, logs and the Referer header. It cannot use PKCE (Proof Key for Code Exchange) or refresh tokens safely, and the token cannot be bound to the client that should hold it. It existed because in 2012 browsers could not send POST requests to another site. Cross-Origin Resource Sharing (CORS) fixed that.</p><p><b>Password</b> (the resource owner password credentials (ROPC) grant) makes the app collect the password of the user. That breaks multi-factor authentication (MFA), passkeys and federated login through a company identity provider, and makes a breach of the app much worse. Request for Comments (RFC) 9700 (2025) says implicit <b>should not</b> and password <b>must not</b> be used. The OAuth 2.1 draft removes both.</p>', lvl: 'core' },
    { q: 'How does a resource server validate a JWT access token?', a: '<p>A JSON Web Token (JWT) is checked in six steps.</p><ol><li>Read the header. Reject the token if <code>alg</code> is not on your <b>allow-list</b>: never <code>none</code>, and never a shared-secret algorithm (HS256, HMAC) for an issuer that signs with a private key (RS256, RSA).</li><li>Find the key by its key ID (<code>kid</code>) in the cached JSON Web Key Set (<b>JWKS</b>), whose address comes from the discovery document of the issuer. On a miss, download it again once.</li><li>Verify the signature.</li><li>Check that <code>iss</code> is the expected issuer and that <code>aud</code> contains <b>this API</b>.</li><li>Check <code>exp</code>, <code>nbf</code> and <code>iat</code>, allowing a small clock difference (30–60 s).</li><li>Check <code>typ</code> (<code>at+jwt</code>, as in Request for Comments (RFC) 9068) and the required scopes.</li></ol>', fu: 'How do you rotate signing keys without downtime? (Publish the new key first, let waiting requests share one download on an unknown key ID, and keep the old key for one token lifetime (time to live, TTL).)', lvl: 'core' },
    { q: 'JWT or opaque tokens? How do you revoke a JWT?', a: '<p>A <b>JSON Web Token (JWT)</b> carries everything needed to check it, so checking needs no network call and scales well. But it stays valid until it expires (<code>exp</code>). An <b>opaque</b> token is only a reference: every check is an introspection call to the authorization server (Request for Comments (RFC) 7662). Cancelling is instant, but the authorization server is now on the path of every request.</p><p>To revoke JWTs: keep them short (5–15 min). Rotate refresh tokens, and cancel the whole chain of refresh tokens when a used one comes back. For sensitive APIs, push a small list of cancelled token IDs (<code>jti</code>) or users (<code>sub</code>) to the validators, or use introspection. Tokens bound to a key of the client (Demonstrating Proof of Possession (DPoP), or mutual TLS (mTLS)) make a stolen copy useless.</p>', lvl: 'deep' },
    { q: 'Where should a single-page app keep its tokens?', a: '<p>Preferably <b>nowhere in the browser</b>. A <b>backend for frontend (BFF)</b> is a confidential client (a server that can keep a secret). It runs the code flow, keeps the tokens on the server and gives the browser an <code>HttpOnly; Secure; SameSite</code> cookie. A cross-site scripting (XSS) attack can then send requests while the page is open, but it cannot steal long-lived tokens.</p><p>Without a BFF: use PKCE (Proof Key for Code Exchange), keep tokens in memory only (not <code>localStorage</code>), give them short lifetimes (time to live, TTL), rotate refresh tokens and set a strict Content Security Policy (CSP).</p>', lvl: 'core' },
    { q: 'How do services authenticate to each other, and how do you keep the user\'s identity across hops?', a: '<p>A service with no user uses the <b>client credentials</b> grant. It proves who it is with <code>private_key_jwt</code> (a statement signed with its private key) or with mutual TLS (mTLS), not with a shared secret, and asks for a token for one specific audience (<code>aud</code>). A workload identity can replace stored secrets altogether: SPIFFE (Secure Production Identity Framework For Everyone) or the identity and access management (IAM) service of the cloud.</p><p>To call the next service <b>for a user</b>, do not forward the same token everywhere. Use <b>token exchange (Request for Comments (RFC) 8693)</b> to get a narrower token for the next audience, with an <code>act</code> claim showing which service is acting. Netflix instead converts tokens at the edge into an internal signed identity object (Passport).</p>', lvl: 'deep' },
    { q: 'RBAC, ABAC or ReBAC: how do you choose?', a: '<ul><li><b>Role-based access control (RBAC)</b>: users get roles, roles get permissions. Simple and easy to audit. It breaks down when rules depend on context, because you need ever more roles (<b>role explosion</b>).</li><li><b>Attribute-based access control (ABAC)</b>: rules over facts about the user, the resource, the action and the environment (region, owner, time, risk score). Written in policy languages such as Rego or Cedar.</li><li><b>Relationship-based access control (ReBAC)</b>: permissions follow relationships (the owner of a folder can view every document in it). Zanzibar, OpenFGA, SpiceDB.</li></ul><p>Most real systems mix them: RBAC for staff, ReBAC for sharing, ABAC conditions on top.</p>', lvl: 'deep' },
    { q: 'Where do you enforce authorisation: gateway, service or database?', a: '<p><b>All three, with different jobs.</b> The gateway authenticates, rejects invalid tokens and checks the broad scopes. The service makes the <b>decision for the specific resource</b>, because only it knows the owner, tenant and status of the order (often through a local call to Open Policy Agent (OPA) or Cedar). The data layer adds tenant filters or Postgres row-level security (RLS) as a backstop against bugs. Broken object-level authorisation (a user reaching an object that is not theirs) is number 1 in the API Security Top 10 of the Open Worldwide Application Security Project (OWASP).</p>', lvl: 'deep' },
    { q: 'An enterprise customer insists on SAML. How does that fit with OIDC?', a: '<p><b>SAML 2.0</b> (Security Assertion Markup Language, 2005) passes signed XML statements through browser redirects and POSTs. It is deeply rooted in company identity providers (IdPs), but awkward for mobile apps and APIs. <b>OpenID Connect (OIDC)</b> uses JSON and JSON Web Tokens (JWTs) on top of OAuth 2.0, and fits single-page apps (SPAs), mobile apps and APIs.</p><p>Federate: your authorization server acts as a SAML service provider towards the IdP of the customer, then issues your own OIDC and OAuth tokens to your apps. Your apps never parse SAML.</p>', lvl: 'core' },
    { q: 'Teams want to keep issuing their own long-lived JWTs with a shared HS256 secret. How do you convince them to move?', a: '<p>Start from risk, not from standards. With a shared HS256 secret (a hash-based message authentication code, HMAC), <b>every service that checks tokens can also create them</b>. So one leaked config file lets an attacker forge admin tokens (JSON Web Tokens, JWTs) for every service. Show that blast radius on their own architecture diagram.</p><p>Offer a paved road: a central OpenID Connect (OIDC) provider, a 10-line resource-server configuration (Spring <code>issuer-uri</code>), public/private key pairs published as a JSON Web Key Set (JWKS), and short token lifetimes (time to live, TTL). Migrate behind the gateway by accepting both issuers until a deadline, measure, then remove the old one. Record it as an architecture decision record (ADR).</p>', lvl: 'deep' },
    { q: 'Scopes vs permissions: what is the difference?', a: '<p>A <b>scope</b> is what the <b>user allowed the client</b> to do (<code>orders:read</code>), an upper bound decided at consent time. A <b>permission</b> is what the <b>user is allowed</b> to do on a particular resource, decided by your policy at request time.</p><p>The effective right is the <b>intersection</b> of the two: a token with <code>orders:write</code> still cannot cancel the order of someone else. Do not encode per-resource permissions as scopes.</p>', lvl: 'core' }
  ],

  code: [
    {
      title: 'Spring Boot 3: resource server with roles and method security', lang: 'java',
      code: `// application.yml
//   spring.security.oauth2.resourceserver.jwt.issuer-uri: https://login.example.com/realms/shop
//   spring.security.oauth2.resourceserver.jwt.audiences: orders-api   # aud check (Boot 3.1+)
// issuer-uri -> discovery -> jwks_uri; iss, exp and nbf are validated automatically.
@Configuration
@EnableMethodSecurity
public class SecurityConfig {

  @Bean
  SecurityFilterChain api(HttpSecurity http) throws Exception {
    http.authorizeHttpRequests(a -> a
            .requestMatchers("/actuator/health").permitAll()
            .requestMatchers(HttpMethod.GET, "/orders/**").hasAuthority("SCOPE_orders:read")
            .anyRequest().authenticated())
        .oauth2ResourceServer(o -> o.jwt(j -> j.jwtAuthenticationConverter(jwtAuth())))
        .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
        .csrf(c -> c.disable());                 // bearer tokens only, no cookies here
    return http.build();
  }

  @Bean
  JwtAuthenticationConverter jwtAuth() {
    JwtGrantedAuthoritiesConverter scopes = new JwtGrantedAuthoritiesConverter(); // scope -> SCOPE_x
    JwtAuthenticationConverter conv = new JwtAuthenticationConverter();
    conv.setJwtGrantedAuthoritiesConverter(jwt -> {
      List<GrantedAuthority> out = new ArrayList<>(scopes.convert(jwt));
      Map<String, Object> realm = jwt.getClaimAsMap("realm_access");          // Keycloak layout
      if (realm != null && realm.get("roles") instanceof Collection<?> roles)
        roles.forEach(r -> out.add(new SimpleGrantedAuthority("ROLE_" + r)));
      return out;
    });
    return conv;
  }
}

@RestController
class OrderController {
  @PostMapping("/orders/{id}/cancel")
  @PreAuthorize("hasAuthority('SCOPE_orders:write') and (hasRole('support') or @orderAuthz.isOwner(#id, authentication))")
  void cancel(@PathVariable String id) { /* ... */ }
}`,
      note: 'Scopes (what the user let the client do) and roles (what the user may do) are both checked. <code>@orderAuthz</code> is your bean that loads the order and compares its owner to <code>authentication.getName()</code> (the <code>sub</code>). Spring Boot compiles with <code>-parameters</code>, so <code>#id</code> resolves.'
    },
    {
      title: 'Python: validate a JWT with PyJWT and the issuer JWKS', lang: 'python',
      code: `# pip install "pyjwt[crypto]>=2.8"
import jwt
from jwt import PyJWKClient

ISSUER = "https://login.example.com/realms/shop"
AUDIENCE = "orders-api"
# jwks_uri comes from f"{ISSUER}/.well-known/openid-configuration"
jwks = PyJWKClient(f"{ISSUER}/protocol/openid-connect/certs",
                   cache_jwk_set=True, lifespan=600)   # cache the key set 10 min

def verify(token: str, needed_scope: str) -> dict:
    signing_key = jwks.get_signing_key_from_jwt(token)  # by 'kid'; refetches on a miss
    claims = jwt.decode(
        token,
        signing_key.key,
        algorithms=["RS256", "ES256"],      # allow-list: never "none", never HS* here
        audience=AUDIENCE,                  # aud must contain this API
        issuer=ISSUER,                      # iss must match exactly
        leeway=30,                          # clock skew for exp / nbf / iat
        options={"require": ["exp", "iat", "iss", "aud", "sub"]},
    )
    if needed_scope not in claims.get("scope", "").split():
        raise PermissionError(f"missing scope {needed_scope}")
    return claims`,
      note: '<code>jwt.decode</code> raises <code>ExpiredSignatureError</code>, <code>InvalidAudienceError</code>, <code>InvalidIssuerError</code> or <code>InvalidSignatureError</code>; map all of them to HTTP 401, and a missing scope to 403.'
    },
    {
      title: 'OPA Rego: RBAC plus ABAC rules for orders', lang: 'js',
      code: `package orders.authz

# OPA 1.x (Rego v1 syntax). Input: {subject, action, resource}
default allow := false

# RBAC: tenant admins may do anything inside their own tenant
allow if {
    "admin" in input.subject.roles
    input.subject.tenant == input.resource.tenant
}

# ABAC: support reads orders in their own region, 08:00-20:00 UTC
allow if {
    input.action == "read"
    "support" in input.subject.roles
    input.subject.region == input.resource.region
    [hour, _, _] := time.clock([time.now_ns(), "UTC"])
    hour >= 8
    hour < 20
}

# Owner may read or cancel their own order until it ships
allow if {
    input.action in {"read", "cancel"}
    input.subject.id == input.resource.owner
    input.resource.status != "shipped"
}

# Explain denials for audit logs
reasons contains "cross-tenant" if input.subject.tenant != input.resource.tenant`,
      note: 'The service calls OPA (sidecar or library) with <code>POST /v1/data/orders/authz</code> and the input built from the verified token claims plus the loaded resource. Policies live in Git, are unit-tested with <code>opa test</code>, and are shipped as signed bundles.'
    }
  ],

  related: ['zero-trust', 'secrets-kms', 'threat-modeling', 'api-design', 'multi-tenancy', 'sd:api-gateway']
});
