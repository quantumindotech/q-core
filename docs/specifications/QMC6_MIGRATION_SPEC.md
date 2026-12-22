# QMC6 MIGRATION SPEC - MODEL A DIKUNCI 22 Des 2026
Model: A Reserve-Backed Custody. QMC5Core.sol dipertahankan utuh sebagai jejak audit.
Fee: 360 PPM / 1.000.000 = 0,036%. Min tx 50.000 unit (0,00050000).
Tesla: 3:6:9 -> 60 PPM relawan : 120 PPM budaya : 180 PPM treasury.
MATO: O(1) pull-based, accRewardPerPoint 1e18, dust di undistributedVolunteerDust.
Governance: queue -> 2 hari -> execute. Tanpa timelock = revert.
Mapping: 0 QMC, 1 KOPI, 2 EDU (ex-SKLH), 3 JAMU, 4 ART (ex-MUSC), 5 FOOD (ex-KULN).
UTY (Tau) = aset sendiri, bukan QMC ID 0.
