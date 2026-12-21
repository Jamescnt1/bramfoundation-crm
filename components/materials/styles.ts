export const materialsStyles = `
.materials{font:14px/1.5 system-ui;color:#193449;max-width:1450px;margin:auto}
.materials header,.materials .tools,.materials form,.materials .stats{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.materials header{background:#17394e;padding:20px;border-radius:12px;color:white;justify-content:space-between}
.materials h1{font-size:24px;font-weight:650}.materials h2{font-size:17px;font-weight:600}
.materials small{display:block;font-size:12px}.materials a{text-decoration:underline}
.materials .stats>div,.materials section{background:white;border:1px solid #d8e2e6;padding:15px;border-radius:9px;margin:12px 0;flex:1;min-width:140px}
.materials b{display:block;font-size:22px}.materials b,.materials strong{color:#086858}
.materials select,.materials input,.materials button{background:white;border:1px solid #c2d2dc;border-radius:6px;padding:8px 12px;max-width:100%}
.materials button{cursor:pointer;font-weight:600}.materials .tools input{margin-left:auto}
.materials button[aria-pressed=true],.materials section button{background:#0d695d;color:white}
.materials p,.materials form{margin:10px 0}.materials [role=status]{background:#e1f4ed;padding:10px}
.materials table{width:100%;background:white;border-collapse:collapse;font-variant-numeric:tabular-nums}
.materials td,.materials th{padding:12px;border-bottom:1px solid #dce5eb;white-space:nowrap;text-align:right}
.materials th{background:#e6eff5}.materials :is(th,td):first-child{text-align:left}
`;
