/*!
 * broo-licenca.js · confere a chave de acesso de um app vendido na BrooStore.
 * Uso:
 *   const lic = BrooLicenca.criar({ produtoId: 123 });
 *   const r = await lic.validar('BROO-XXXX-XXXX-XXXX-XXXX');   // ao digitar a chave
 *   if (r.ok) liberarApp();  else mostrarErro(r.mensagem);
 *   // A cada abertura do app:  const r = await lic.conferirSalva();
 * Sem dependências. Funciona no navegador e em apps web empacotados (PWA, Capacitor, Electron).
 */
(function (global) {
  'use strict';
  var API = 'https://mercadopago-final.onrender.com/api/validar_chave';
  var CHAVE_LOCAL = 'broo_licenca_';
  var CHAVE_APARELHO = 'broo_aparelho';

  function ler(k) { try { return global.localStorage.getItem(k); } catch (e) { return null; } }
  function gravar(k, v) { try { global.localStorage.setItem(k, v); } catch (e) { /* modo privado */ } }
  function apagar(k) { try { global.localStorage.removeItem(k); } catch (e) { /* idem */ } }

  function idAparelho() {
    var id = ler(CHAVE_APARELHO);
    if (!id) {
      var bytes = new Uint8Array(16);
      (global.crypto || {}).getRandomValues ? global.crypto.getRandomValues(bytes) : bytes.forEach(function (_, i) { bytes[i] = Math.random() * 256; });
      id = Array.prototype.map.call(bytes, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
      gravar(CHAVE_APARELHO, id);
    }
    return id;
  }

  function criar(opcoes) {
    if (!opcoes || !opcoes.produtoId) throw new Error('BrooLicenca: informe produtoId');
    var produtoId = Number(opcoes.produtoId);
    var local = CHAVE_LOCAL + produtoId;
    var toleranciaOfflineDias = opcoes.toleranciaOfflineDias == null ? 3 : opcoes.toleranciaOfflineDias;

    function validar(chave) {
      chave = String(chave || '').trim().toUpperCase();
      if (!chave) return Promise.resolve({ ok: false, codigo: 'vazia', mensagem: 'Digite a sua chave.' });
      return fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chave_serial: chave, product_id: produtoId, device_id: idAparelho() })
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          var ok = j.status === 'valid';
          if (ok) gravar(local, JSON.stringify({ chave: chave, conferida_em: Date.now(), expira_em: j.licenca && j.licenca.expira_em }));
          else if (r.status !== 429 && r.status < 500) apagar(local);
          return { ok: ok, codigo: j.codigo || String(r.status), mensagem: j.message || '', licenca: j.licenca || null };
        });
      }).catch(function () {
        // Sem internet: aceita a chave salva por alguns dias.
        var salva = null;
        try { salva = JSON.parse(ler(local) || 'null'); } catch (e) { salva = null; }
        var dentro = salva && salva.chave === chave && (Date.now() - salva.conferida_em) < toleranciaOfflineDias * 864e5;
        return { ok: !!dentro, codigo: 'offline', mensagem: dentro ? 'Sem internet: usando a última conferência.' : 'Sem internet. Conecte-se para ativar.' };
      });
    }

    function conferirSalva() {
      var salva = null;
      try { salva = JSON.parse(ler(local) || 'null'); } catch (e) { salva = null; }
      if (!salva || !salva.chave) return Promise.resolve({ ok: false, codigo: 'sem_chave', mensagem: 'Digite a sua chave de acesso.' });
      return validar(salva.chave);
    }

    function esquecer() { apagar(local); }

    return { validar: validar, conferirSalva: conferirSalva, esquecer: esquecer, idAparelho: idAparelho };
  }

  global.BrooLicenca = { criar: criar };
})(typeof window !== 'undefined' ? window : this);
