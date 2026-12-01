#!/usr/bin/env python3
"""A marca de boa notícia (`boa_noticia`), pedida pelo dono em 01/12/2026.

Campo opcional das principais e do radar. Só existe quando é `true`: o site acende a notícia em verde.
Roda o valida.py de verdade sobre uma cópia do repositório: a edição com a marca passa do mesmo jeito que
passava sem ela; `false` e texto no lugar de `true` são recusados; a edição em texto diz "Boa notícia.".
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "ferramentas"))

import valida  # noqa: E402

EXEMPLO = os.path.join(RAIZ, "testes", "fixtures", "edicao-exemplo.json")  # tem principais e radar


def roda(raiz, *args):
    r = subprocess.run([sys.executable, "-B", os.path.join(raiz, "ferramentas", "valida.py"), "--raiz", raiz, *args],
                       capture_output=True, text=True, timeout=120)
    return r.returncode, r.stdout + r.stderr


class BoaNoticia(unittest.TestCase):
    def setUp(self):
        self.pasta = tempfile.mkdtemp(prefix="boa-noticia-")
        self.raiz = os.path.join(self.pasta, "repo")
        shutil.copytree(RAIZ, self.raiz, ignore=shutil.ignore_patterns(".git", "testes", "__pycache__", "assets"))
        self.arquivo = os.path.join(self.pasta, "edicao.json")
        with open(EXEMPLO, encoding="utf-8") as f:
            self.edicao = json.load(f)

    def tearDown(self):
        shutil.rmtree(self.pasta, ignore_errors=True)

    def valida_edicao(self):
        with open(self.arquivo, "w", encoding="utf-8") as f:
            json.dump(self.edicao, f, ensure_ascii=False, indent=2)
        return roda(self.raiz, "--edicao", self.arquivo)

    def linhas_da_marca(self, saida):
        return [linha for linha in saida.splitlines() if "boa_noticia" in linha]

    def test_o_campo_e_opcional_nas_principais_e_no_radar_e_vem_antes_das_fontes(self):
        for tipo in ("principal", "radar"):
            ordem = valida.ORDEM[tipo]
            self.assertIn("boa_noticia", ordem)
            self.assertIn("boa_noticia", valida.OPCIONAIS[tipo])
            self.assertEqual(ordem.index("boa_noticia") + 1, ordem.index("fontes"))

    def test_a_marca_true_nao_muda_o_resultado_da_validacao(self):
        antes = self.valida_edicao()
        self.edicao["principais"][0]["boa_noticia"] = True
        self.edicao["radar"][0]["boa_noticia"] = True
        depois = self.valida_edicao()
        self.assertEqual(antes, depois)
        self.assertEqual(self.linhas_da_marca(depois[1]), [])

    def test_false_e_recusado_o_campo_so_existe_quando_e_true(self):
        self.edicao["radar"][0]["boa_noticia"] = False
        codigo, saida = self.valida_edicao()
        self.assertNotEqual(codigo, 0)
        linhas = self.linhas_da_marca(saida)
        self.assertEqual(len(linhas), 1, saida)
        self.assertIn("radar[0].boa_noticia", linhas[0])
        self.assertIn("só existe quando é true", linhas[0])

    def test_texto_no_lugar_de_true_e_recusado(self):
        self.edicao["principais"][0]["boa_noticia"] = "sim"
        codigo, saida = self.valida_edicao()
        self.assertNotEqual(codigo, 0)
        linhas = self.linhas_da_marca(saida)
        self.assertEqual(len(linhas), 1, saida)
        self.assertIn("principais[0].boa_noticia", linhas[0])
        self.assertIn("true ou false", linhas[0])

    def test_o_modelo_do_rascunho_ensina_o_campo(self):
        import publica
        self.assertEqual(publica.MODELO.count('"boa_noticia": true,'), 2, "uma vez na principal e uma no radar")
        self.assertIn("Promessa, anúncio e previsão não contam", publica.MODELO)
        self.assertFalse(publica.confere_modelo(), "o modelo e o esquema têm de bater")

    def test_a_edicao_em_texto_diz_boa_noticia(self):
        with open(os.path.join(RAIZ, "ferramentas", "publica.py"), encoding="utf-8") as f:
            fonte = f.read()
        self.assertIn('if item.get("boa_noticia") is True:\n        linhas.append("Boa notícia.")', fonte)


if __name__ == "__main__":
    unittest.main()
