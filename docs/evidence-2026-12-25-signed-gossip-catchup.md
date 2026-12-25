# Evidence: Penutupan Tiga Jalur Transaksi Tanpa Tanda Tangan

Tanggal: 25 Desember 2026
Commit: 7777c98 (main, sudah di-push ke origin)
Node: APAC :8545, UAE :8546, EU :8547

## Temuan

1. `uqy_gossipTx` menerima objek transaksi karangan (`txObj`) plus hash
   sembarang, tanpa tanda tangan. Akun yang `pqcPublicKeyHash`-nya null
   melewati seluruh pemeriksaan di `processTransaction`.
2. Transaksi JSON lewat `eth_sendRawTransaction` jatuh ke
   `handleRpcRequest` dan juga tanpa pemeriksaan untuk akun belum-PQC.
3. `catchUp` memutar ulang field transaksi dari peer tanpa verifikasi
   tanda tangan, dan membuang field `pqcSignature`. Hash mismatch hanya
   dicatat di log, state tetap disimpan.

## Perbaikan (lab/uqy_rpc_server.js, lab/uqy_node_lab.js)

- Gossip mengirim transaksi mentah bertanda tangan (`raw`), bukan `txObj`.
  Penerima mem-parse dengan `parseEthTx`, memulihkan pengirim dari tanda
  tangan ECDSA (`recoverAddress`), dan mencocokkan hash.
- Transaksi JSON ditolak untuk akun yang belum terikat PQC.
- Transaksi block menyimpan `raw`. `catchUp` wajib memverifikasi `raw`
  dan hash; transaksi PQC diteruskan lengkap dengan signature-nya;
  transaksi legacy tanpa tanda tangan ditolak.

## Bukti Uji

- Serangan gossip format lama ditolak:
  `GOSSIP_REJECTED: raw signed tx required`
- Serangan JSON palsu ditolak:
  `PQC_REQUIRED: JSON tx rejected for unbound account`
- Block tidak bergerak saat serangan: tetap 0xd di ketiga node.
- Transfer sah 10 UTY via MetaMask: ketiga node naik 0xd -> 0xe,
  kedua peer menjawab `synced`.
- EU dimatikan, transfer sah 100 UTY
  (tx 0xe13af80d1c09fa569bcb7dcd4d5bdb7b16a35c73e50ff54c9b0d52abe6b23d19)
  masuk di APAC/UAE (0xf). EU dihidupkan lagi:
  `EU CATCHUP block 15 0x2b3ae4065aca0ad2ed0e235a4abc135480858cb47b9882947fbf4d57e9eace17 MATCH`
  Ketiga node berakhir di 0xf.

## Catatan Terbuka

- Block lama sampai 14 tidak punya `raw`; node yang tertinggal di bawah
  14 akan menolak catchUp. Ketiga node saat ini sinkron di 15.
- Mismatch hash saat catchUp masih hanya dicatat; rollback belum ada.
- `uqy_getBlocks` masih terbuka untuk siapa pun yang menjangkau RPC
  (saat ini localhost saja).
