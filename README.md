# BLUDV para Stremio

Manifesto de instalação online:
https://bludv-stremio-addon-gold.vercel.app/manifest.json

## Hospedagem na Vercel

O projeto usa o Container Runtime da Vercel. `Dockerfile.vercel` reúne o addon
Node.js 24 e a imagem oficial FlareSolverr 3.5.2. O addon recebe as requisições
públicas; a API do solver escuta apenas em `127.0.0.1:8191`, dentro do container.
Não exige um computador doméstico ligado nem uma VPS externa.

O domínio da origem é configurado por `BLUDV_BASE_URL`, atualmente
`https://bludv2.com`. O endereço privado do solver é definido no Dockerfile por
`FLARESOLVERR_URL`. Não publique ou encaminhe a API do solver para a internet.

Para publicar no projeto existente:

```sh
vercel deploy --prod --project bludv-stremio-addon --scope dolp1
```

O container inicia o FlareSolverr junto com o servidor HTTP, aguarda sua
inicialização quando necessário e encerra os processos ao receber SIGTERM.
A Vercel pode desligar instâncias ociosas; o próximo acesso as inicia novamente.

## Consulta ao BLUDV

A API WordPress fornece o catálogo e os metadados. Os botões de download são
extraídos do HTML público, pois não aparecem mais em `content.rendered`.
O FlareSolverr trata as páginas protegidas e o callback usando uma sessão de
navegador por resolução. Os cookies e o User-Agent são preservados durante o
fluxo, e a sessão é destruída ao concluir ou falhar. No máximo duas sessões
ficam ativas simultaneamente por instância.

O callback da origem exige uma espera; o resolver aguarda pelo menos 12 segundos
depois da emissão do link, sem contar a inicialização ou fila do navegador.
Consultas sem cache podem levar mais de um minuto quando há vários links e
metadados de coleções; não há garantia de carregamento instantâneo.
Respostas completas ficam em cache por 10 minutos e
magnets resolvidos por 30 minutos, na memória de cada instância. Falhas e
respostas vazias ou com links que falharam não são armazenadas nesse cache.
Respostas com todos os links resolvidos, mas metadados indisponíveis, usam 60 segundos.

Para coleções de filmes, o addon consulta metadados públicos do torrent e confere
o hash antes de escolher o arquivo pelo ano do filme. Legendas preservam seus
índices na lista. Se o arquivo não puder ser identificado sem ambiguidade,
a opção exibe um aviso. A disponibilidade de peers/seeds continua dependendo
do torrent; resolver o magnet não garante que haja alguém enviando o vídeo.

Séries respeitam a temporada e a linha do episódio solicitado. Pacotes sem
identificação individual de episódio não são retornados, pois exigiriam
identificar o arquivo correto dentro do torrent.

## Execução local

Com Node.js 24, execute `npm ci` e `npm start`. Também foi testado com Node.js 26.
No Windows, é possível abrir `Iniciar-BLUDV.cmd`. O manifesto local é
`http://localhost:7000/manifest.json`. A execução local pode consultar diretamente
a origem sem configurar FlareSolverr quando a rede não recebe o desafio.

## Verificação

`npm test` verifica o parser, os filtros, os destinos permitidos, os cookies,
os redirecionamentos, o cache e o ciclo de vida das sessões FlareSolverr, com
respostas simuladas a partir do protocolo observado. Não depende da rede.

Os testes públicos verificam respostas de catálogos e streams, hashes, trackers
e a separação entre episódios. Isso não comprova disponibilidade de peers nem
reprodução de todos os títulos. Mudanças na origem ou em sua proteção podem
exigir novas adaptações.
