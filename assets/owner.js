/* Owner session. The token is typed by Jovaun and kept in sessionStorage only.
   It is never written into this file. */
(function () {
  var KEY = "got-owner-token";
  var REPO = "contactmrjemison-dotcom/gas-or-trash";
  var OWNER = "contactmrjemison-dotcom";
  window.GOT_OWNER = { ok: false, login: "" };

  function headers(token) {
    return {
      Authorization: "Bearer " + token,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      "X-GitHub-Api-Version": "2022-11-28"
    };
  }

  function token() {
    try { return sessionStorage.getItem(KEY) || ""; } catch (err) { return ""; }
  }

  async function verify(raw) {
    var value = String(raw || "").trim();
    if (!value) return false;
    var h = headers(value);
    var repoRes = await fetch("https://api.github.com/repos/" + REPO, { headers: h });
    if (!repoRes.ok) throw new Error("GitHub refused that token.");
    var repo = await repoRes.json();
    var perms = repo.permissions || {};
    if (!perms.push && !perms.maintain && !perms.admin) {
      throw new Error("That token cannot update this repo. It needs Contents: Read and write.");
    }
    var userRes = await fetch("https://api.github.com/user", { headers: h });
    if (userRes.ok) {
      var user = await userRes.json();
      if ((user.login || "") !== OWNER) {
        throw new Error("Sign in with the GitHub account " + OWNER + ".");
      }
      window.GOT_OWNER.login = user.login;
    } else {
      window.GOT_OWNER.login = OWNER;
    }
    try { sessionStorage.setItem(KEY, value); } catch (err) { /* private mode */ }
    window.GOT_OWNER.ok = true;
    return true;
  }

  window.GOT_OWNER.loginWith = verify;
  window.GOT_OWNER.logout = function () {
    try { sessionStorage.removeItem(KEY); } catch (err) { /* ignore */ }
    window.GOT_OWNER.ok = false;
    window.GOT_OWNER.login = "";
  };
  window.GOT_OWNER.token = token;

  window.GOT_OWNER.saveJson = async function (path, obj, message) {
    var value = token();
    if (!value || !window.GOT_OWNER.ok) throw new Error("Sign in first.");
    var h = headers(value);
    var current = await fetch("https://api.github.com/repos/" + REPO + "/contents/" + path, { headers: h });
    var sha = "";
    if (current.ok) sha = (await current.json()).sha || "";
    var body = {
      message: message,
      content: btoa(unescape(encodeURIComponent(JSON.stringify(obj, null, 2) + "\n"))),
      branch: "main"
    };
    if (sha) body.sha = sha;
    var saved = await fetch("https://api.github.com/repos/" + REPO + "/contents/" + path, {
      method: "PUT",
      headers: h,
      body: JSON.stringify(body)
    });
    if (!saved.ok) throw new Error("GitHub did not save that file.");
    return saved.json();
  };

  window.GOT_OWNER.ready = (async function () {
    var existing = token();
    if (!existing) return false;
    try { return await verify(existing); }
    catch (err) {
      window.GOT_OWNER.logout();
      return false;
    }
  })();
})();
