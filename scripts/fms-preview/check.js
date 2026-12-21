// Append only to a disposable test copy of beta.html.
const visible = selector=>[...document.querySelectorAll(selector)].filter(el=>el.getClientRects().length);
const first = selector=>visible(selector)[0];
const pause=()=>new Promise(resolve=>setTimeout(resolve,100));
const click=async text=>{
  const b=visible('button,summary,a').find(el=>el.innerText.trim().includes(text));
  if(!b)throw Error("Missing "+text);
  b.click();await pause();
};
const change=async (selector,v)=>{
  const input=first(selector);
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(input,v);
  input.dispatchEvent(new Event("input",{bubbles:true}));await pause();
};
function check(selector,text){
  if(!first(selector)?.innerText.includes(text))throw Error(selector+" missing "+text);
}
async function run(){
  await click("Customers");await click("Main floor renovation");await click("Sales");
  await click("Add from catalog");await click("Add · $4.50");
  await change('[aria-label="Quantity"]',"1000");
  await click("Duplicate");await click("Revise");await click("Confirm");
  check("nav[aria-label='Sales documents']","Superseded");
  check(".metrics","$0.00");
  await click("Approve & convert");first("dialog[open] input[type=checkbox]").click();await pause();await click("Confirm");
  check(".metrics","$4,500.00");
  await click("Invoice or remove");
  await change(".billing input","2000");await click("Create invoice");await click("Confirm");
  check(".statement","$2,000.00");check(".metrics","$2,500.00");
  await change('[aria-label="Practice payment"]',"2001");await click("Simulate payment");
  check("[role=alert]","outstanding invoice balance");
  await change('[aria-label="Practice payment"]',"750");await click("Simulate payment");await click("Confirm");
  check(".metrics","$1,250.00");
  await click("From SO-01");await click("Invoice or remove");
  await change(".billing input","2501");await click("Create invoice");
  check("[role=alert]","remaining balance");
  await click("All remaining");await click("Create invoice");await click("Confirm");
  check(".statement","$2,500.00");
  await click("From SO-01");await click("+ Change order");
  await click("Add from catalog");await click("Add · $42/");
  await click("Approve change");first("dialog[open] input[type=checkbox]").click();await pause();await click("Confirm");
  check(".metrics","$4,542.00");
  await click("Invoice or remove");await click("All remaining");
  await click("Remove scope");await click("Confirm");
  check(".statement","-$42.00");
  await click("Entire job costs");check(".rollup","$2,750.00");
  await click("Customers");await click("Upstairs carpet");await click("Sales");
  check("nav[aria-label='Sales documents']","Invoices · 0");
  await click("Customers");await click("Main floor renovation");await click("Sales");
  check("nav[aria-label='Sales documents']","Invoices · 2");
  async function pick(label,value){
    const menu=first('[aria-label="'+label+'"]');
    menu.value=value;
    menu.dispatchEvent(new Event("change",{bubbles:true}));
    await pause();
  }
  const create="New document", convert="Convert to";
  await pick(create,"EST");
  await click("Add from catalog");await click("Add · $42/");
  await pick(convert,"CO");
  check(".summary","$42.00");
  await pick(convert,"INV");
  check(".summary","$42.00");
  await pick(convert,"EST");
  check(".summary","$42.00");
  await pick(create,"CO");check(".summary","$0.00");
  await pick(create,"INV");check(".summary","$0.00");
  await click("EST-04 · Draft");
  await click("Approve & convert");first("dialog[open] input[type=checkbox]").click();await pause();await click("Confirm");
  await pick(convert,"INV");
  check(".summary","$42.00");
  await click("Issue invoice");await click("Confirm");
  check(".statement","$42.00");
  await pick(convert,"INV");await click("Issue invoice");
  check("[role=alert]","approved scope");
  await pick(convert,"CO");check(".summary","$42.00");
  await pick(convert,"EST");check(".summary","$42.00");
  check(".metrics","$4,542.00");
  await pick(create,"EST");
  await click("Add from catalog");await click("Add · $4.50");
  await change('[aria-label="Quantity"]',"100");
  for(const [action,review,index] of [["Email","Review email",1],["Send for signature","Review signature request",3]]){
    await click(action);
    const options=first('[aria-label="Job contact"]').options;
    if(options.length!==4)throw Error("contacts");
    await pick("Job contact",options[index].value);
    await click(review);
    check(".delivery",index===1?"project@example.invalid":"site@example.invalid");
    await click("Confirm simulation");
    check("[role=status]","Nothing sent");
  }
  check(".commands:not(.docMenus)","Draft");
  await click("Print");
  check(".estimateSheet","$450.00");
  document.title="PASS";
}
setTimeout(()=>run().catch(e=>document.title="FAIL "+e.message),400);
