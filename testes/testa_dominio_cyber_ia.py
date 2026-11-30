#!/usr/bin/env python3
"""O sexto domínio, Cyber/IA (`cyber_ia`), pedido do dono em 30/11/2026.

Roda o valida.py de verdade sobre uma cópia do repositório: a régua com os 6 domínios passa; régua com domínio
estranho ou fora de ordem não passa; edição antiga, de antes do domínio, passa com os 5 de origem; edição do
dia sem o `cyber_ia` é recusada.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def roda(raiz, *args):
    r = subprocess.run([sys.executable, "-B", os.path.join(raiz, "ferramentas", "valida.py"), "--raiz", raiz, *args],
                       capture_output=True, text=True, timeout=120)
    return r.returncode, r.stdout + r.stderr


class DominioCyberIA(unittest.TestCase):
    def setUp(self):
        self.pasta = tempfile.mkdtemp(prefix="cyber-ia-")
        self.raiz = os.path.join(self.pasta, "repo")
        shutil.copytree(RAIZ, self.raiz, ignore=shutil.ignore_patterns(".git", "testes", "__pycache__", "assets"))
        self.regua_arq = os.path.join(self.raiz, "dados", "regua.json")
        with open(self.regua_arq, encoding="utf-8") as f:
            self.regua = json.load(f)

    def tearDown(self):
        shutil.rmtree(self.pasta, ignore_errors=True)

    def grava_regua(self):
        with open(self.regua_arq, "w", encoding="utf-8") as f:
            json.dump(self.regua, f, ensure_ascii=False, indent=2)

    def test_a_regua_tem_o_sexto_dominio_com_criterio_em_cada_nivel(self):
        ids = [d["id"] for d in self.regua["dominios"]]
        self.assertEqual(ids, ["energia", "alimentos", "cambio", "suprimentos", "conflito", "cyber_ia"])
        cyber = self.regua["dominios"][-1]
        self.assertEqual(cyber["nome"], "Cyber/IA")
        for nivel in self.regua["niveis_alerta"]:
            celula = nivel["criterios"]["cyber_ia"]
            self.assertEqual(celula["codigo"], "cyber_ia.%d" % nivel["nivel"])
            self.assertTrue(celula["eventos"], "nível %d sem critério" % nivel["nivel"])

    def test_o_repositorio_inteiro_passa_inclusive_a_edicao_antiga_com_5_dominios(self):
        codigo, saida = roda(self.raiz, "--tudo")
        self.assertEqual(codigo, 0, saida)

    def test_regua_com_dominio_estranho_ou_fora_de_ordem_nao_passa(self):
        self.regua["dominios"].append(dict(self.regua["dominios"][-1], id="outro"))
        self.grava_regua()
        codigo, saida = roda(self.raiz, "--dados")
        self.assertNotEqual(codigo, 0)
        self.assertIn("domínios de origem", saida)
        self.regua["dominios"].pop()
        self.regua["dominios"].insert(0, self.regua["dominios"].pop())  # cyber_ia na frente
        self.grava_regua()
        codigo, saida = roda(self.raiz, "--dados")
        self.assertNotEqual(codigo, 0)
        self.assertIn("domínios de origem", saida)

    def test_edicao_do_dia_sem_cyber_ia_e_recusada(self):
        edicao = os.path.join(self.raiz, "edicoes", "2026-11-23.json")
        codigo, saida = roda(self.raiz, "--edicao", edicao, "--dia", "2026-11-23")
        self.assertNotEqual(codigo, 0)
        self.assertIn("alerta.dominios", saida)
        self.assertIn("cyber_ia", saida)


if __name__ == "__main__":
    unittest.main()
