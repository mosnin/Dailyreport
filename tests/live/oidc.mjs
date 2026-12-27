// Throwaway localhost identity provider for testing the transitional sign-in path.
// No external credentials, network requests, test sign-in endpoints or ports in production.
import { createServer } from "node:http";
import { createHash, randomUUID } from "node:crypto";
import { SignJWT, exportJWK, generateKeyPair } from "jose";

const issuer = "http://127.0.0.1:3226";
const callback = process.env.PRIVATE_FIXTURE==="1"
  ? "http://localhost:3026/api/auth/callback/reports"
  : "http://localhost:3000/api/auth/callback/reports";
const audience = "local-reports";
const { publicKey, privateKey } = await generateKeyPair("RS256");
const jwk = { ...await exportJWK(publicKey), alg: "RS256", kid: "fixture", use: "sig" };
const codes = new Map();
const email = process.env.LOCAL_TEST_ADDRESS;
if (!/^fixture-[a-f0-9]+@example\.test$/.test(email)) throw Error("Use a new fictional address.");
const server = createServer(async (req, res) => {
  const url = new URL(req.url, issuer);
  const params = url.searchParams;
  const json = value => res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(value));
  if (req.headers.host !== "127.0.0.1:3226") return res.writeHead(400).end();
  if (url.pathname === "/.well-known/openid-configuration") return json({
    issuer, authorization_endpoint: issuer + "/authorize", token_endpoint: issuer + "/token",
    jwks_uri: issuer + "/jwks", id_token_signing_alg_values_supported: ["RS256"],
    code_challenge_methods_supported: ["S256"], response_types_supported: ["code"],
    token_endpoint_auth_methods_supported: ["client_secret_basic"],
  });
  if (url.pathname === "/jwks") return json({ keys: [jwk] });
  if (url.pathname === "/authorize" && params.get("redirect_uri") === callback &&
      params.get("client_id") === audience && params.get("code_challenge_method") === "S256" &&
      params.get("state") && params.get("nonce") && params.get("code_challenge")) {
    const code = randomUUID();
    codes.set(code, { nonce: params.get("nonce"), challenge: params.get("code_challenge") });
    const target = new URL(callback);
    target.search = new URLSearchParams({ code, state: params.get("state"), iss: issuer });
    return res.writeHead(302, { Location: target.href }).end();
  }
  if (url.pathname === "/token" && req.method === "POST" &&
      req.headers.authorization === "Basic " + Buffer.from(audience + ":local-fixture-only").toString("base64")) {
    let body = "";
    for await (const chunk of req) body += chunk;
    const auth = new URLSearchParams(body);
    const record = codes.get(auth.get("code"));
    codes.delete(auth.get("code"));
    if (record && auth.get("redirect_uri") === callback &&
        createHash("sha256").update(auth.get("code_verifier")).digest("base64url") === record.challenge) {
      const id_token = await new SignJWT({ email, email_verified: true, name: "Fixture", nonce: record.nonce })
        .setProtectedHeader({ alg: "RS256", kid: jwk.kid })
        .setSubject(email.split("@")[0]).setAudience(audience).setIssuer(issuer)
        .setIssuedAt().setExpirationTime("5m").sign(privateKey);
      return json({ token_type: "Bearer", access_token: randomUUID(), id_token, expires_in: 300 });
    }
  }
  console.log("Unexpected localhost request", url.pathname);
  res.writeHead(400).end();
});
server.listen(3226, "127.0.0.1", () => console.log("Local test provider ready"));
