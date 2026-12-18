// BrooLicenca.cs · confere a chave de acesso de um jogo vendido na BrooStore (Unity 2019.4+).
// Uso:
//   StartCoroutine(BrooLicenca.Validar(123, chaveDigitada, r => { if (r.ok) Liberar(); else Mostrar(r.mensagem); }));
//   // A cada abertura do jogo:
//   StartCoroutine(BrooLicenca.ConferirSalva(123, r => { ... }));
// Funciona em Windows, Mac, Linux, Android e WebGL (a API aceita qualquer origem nesta rota).
using System;
using System.Collections;
using System.Text;
using UnityEngine;
using UnityEngine.Networking;

public static class BrooLicenca
{
    const string Api = "https://mercadopago-final.onrender.com/api/validar_chave";
    const int ToleranciaOfflineDias = 3;

    [Serializable] class Pedido { public string chave_serial; public int product_id; public string device_id; }
    [Serializable] public class Licenca { public string chave; public string plano; public bool vitalicia; public string expira_em; public int dias_restantes; }
    [Serializable] class Resposta { public string status; public string codigo; public string message; public Licenca licenca; }

    public class Resultado
    {
        public bool ok;
        public string codigo;
        public string mensagem;
        public Licenca licenca;
    }

    static string IdAparelho()
    {
        var id = SystemInfo.deviceUniqueIdentifier;
        if (string.IsNullOrEmpty(id) || id == SystemInfo.unsupportedIdentifier)
        {
            id = PlayerPrefs.GetString("broo_aparelho", "");
            if (string.IsNullOrEmpty(id)) { id = Guid.NewGuid().ToString("N"); PlayerPrefs.SetString("broo_aparelho", id); }
        }
        return id;
    }

    public static IEnumerator Validar(int produtoId, string chave, Action<Resultado> pronto)
    {
        chave = (chave ?? "").Trim().ToUpperInvariant();
        if (chave.Length == 0) { pronto(new Resultado { ok = false, codigo = "vazia", mensagem = "Digite a sua chave." }); yield break; }

        var corpo = JsonUtility.ToJson(new Pedido { chave_serial = chave, product_id = produtoId, device_id = IdAparelho() });
        using (var req = new UnityWebRequest(Api, "POST"))
        {
            req.uploadHandler = new UploadHandlerRaw(Encoding.UTF8.GetBytes(corpo));
            req.downloadHandler = new DownloadHandlerBuffer();
            req.SetRequestHeader("Content-Type", "application/json");
            req.timeout = 15;
            yield return req.SendWebRequest();

            string salvaKey = "broo_licenca_" + produtoId;
            if (req.responseCode == 0)  // sem internet
            {
                bool dentro = PlayerPrefs.GetString(salvaKey, "") == chave &&
                              (DateTime.UtcNow - new DateTime(long.Parse(PlayerPrefs.GetString(salvaKey + "_em", "0")), DateTimeKind.Utc)).TotalDays < ToleranciaOfflineDias;
                pronto(new Resultado { ok = dentro, codigo = "offline", mensagem = dentro ? "Sem internet: usando a última conferência." : "Sem internet. Conecte-se para ativar." });
                yield break;
            }

            Resposta r = null;
            try { r = JsonUtility.FromJson<Resposta>(req.downloadHandler.text); } catch { r = null; }
            bool ok = r != null && r.status == "valid";
            if (ok)
            {
                PlayerPrefs.SetString(salvaKey, chave);
                PlayerPrefs.SetString(salvaKey + "_em", DateTime.UtcNow.Ticks.ToString());
            }
            else if (req.responseCode != 429 && req.responseCode < 500)
            {
                PlayerPrefs.DeleteKey(salvaKey);
            }
            PlayerPrefs.Save();
            pronto(new Resultado { ok = ok, codigo = r != null ? r.codigo : req.responseCode.ToString(), mensagem = r != null ? r.message : "Falha ao conferir a chave.", licenca = r != null ? r.licenca : null });
        }
    }

    public static IEnumerator ConferirSalva(int produtoId, Action<Resultado> pronto)
    {
        var chave = PlayerPrefs.GetString("broo_licenca_" + produtoId, "");
        if (chave.Length == 0) { pronto(new Resultado { ok = false, codigo = "sem_chave", mensagem = "Digite a sua chave de acesso." }); yield break; }
        yield return Validar(produtoId, chave, pronto);
    }
}
