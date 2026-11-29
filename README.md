# BLUDV para Stremio

Manifesto de instalação: https://bludv-stremio-addon-gold.vercel.app/manifest.json

## Executar

Requer Node.js 20.19 ou superior. Execute `npm ci` e `npm start`.
O manifesto local fica em `http://localhost:7000/manifest.json`.

`BLUDV_BASE_URL` configura a origem, atualmente `https://bludv2.com`.
Na Vercel, atualize essa variável em Production antes de publicar uma mudança de domínio.

## Compatibilidade com o site atual

A API WordPress fornece o catálogo e os metadados. Os links de download são
extraídos do HTML público da postagem, pois não aparecem mais em `content.rendered`.
O resolver acompanha os redirecionamentos de `/gate/go/`, mantém cookies isolados
por consulta e lê o magnet na resposta final, sem executar JavaScript externo.

O callback da origem rejeita consultas rápidas demais. O resolver aguarda até
12 segundos desde o início da resolução; uma consulta sem cache levou cerca de
15 segundos nos testes locais. Magnets resolvidos ficam em cache por 30 minutos
na instância da função. Falhas não ficam em cache. Mudanças no fluxo ou nos
domínios intermediários podem exigir atualização do resolver.

Nas séries, o addon seleciona a temporada da postagem e a linha do episódio
solicitado pelo Stremio. Pacotes sem identificação individual de episódio não
são retornados, pois exigiriam identificar o arquivo correto dentro do torrent.

## Verificação

`npm test` verifica o parser, o filtro de episódios, a restrição de destinos,
os cookies por domínio, os redirecionamentos e o comportamento do cache com
um fluxo HTTP simulado a partir do observado no site. Não depende da rede.

Os testes de integração reais verificam catálogos e respostas `stream` com
hashes e trackers. Isso não comprova disponibilidade de peers nem reprodução.
