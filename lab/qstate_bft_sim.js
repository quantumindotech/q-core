// QSTATE BFT Quorum Lab Simulator (Small-Scale: 4, 7, 10 Validators)
// Status: OFFLINE RESEARCH SIMULATION (Cycle I - Stage 2)

function runQuorumSimulation(totalValidators, offlineValidators, maliciousValidators) {
  const fMax = Math.floor((totalValidators - 1) / 3);
  const bftMinQuorum = 2 * fMax + 1;
  const qstateQuorum = Math.ceil(totalValidators * 0.67); // 67% threshold

  const honestOnline = totalValidators - offlineValidators - maliciousValidators;
  const isSafe = (offlineValidators + maliciousValidators) <= fMax;
  const hasLiveness = honestOnline >= qstateQuorum;

  console.log("----------------------------------------------------");
  console.log(`🧪 SIMULASI QSTATE (${totalValidators} Validator)`);
  console.log(`   Batas f_max BFT     : ${fMax} node rusak/jahat`);
  console.log(`   Kuorum Min BFT      : ${bftMinQuorum} suara`);
  console.log(`   Target QSTATE (67%) : ${qstateQuorum} suara`);
  console.log(`   Kondisi Node        : ${honestOnline} jujur online | ${offlineValidators} mati | ${maliciousValidators} jahat`);
  console.log(`   Keamanan (Safety)   : ${isSafe ? "✅ AMAN (<= f_max)" : "⚠️ RAWAN (> f_max)"}`);
  console.log(`   Keaktifan (Liveness): ${hasLiveness ? "✅ FINAL (Kuorum Tercapai)" : "⏸️ HALT (Menunggu Kuorum)"}`);
}

console.log("=== UJI LABORATORIUM KONSORSIUM QSTATE (OFFLINE) ===");
runQuorumSimulation(4, 0, 1);   // 4 validator, 1 jahat -> 3 jujur (75% >= 3) -> FINAL
runQuorumSimulation(7, 1, 1);   // 7 validator, 1 mati, 1 jahat -> 5 jujur (71.4% >= 5) -> FINAL
runQuorumSimulation(10, 2, 1);  // 10 validator, 2 mati, 1 jahat -> 7 jujur (70% >= 7) -> FINAL
runQuorumSimulation(10, 3, 1);  // 10 validator, 3 mati, 1 jahat -> 6 jujur (< 7) -> HALT (Liveness berhenti aman)
