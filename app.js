const $ = (id) => document.getElementById(id);
let currentType = "url";
let qrCode = null;
let logoData = null;
let currentPayload = "";
let currentTitle = "Your QR code";
let history = JSON.parse(localStorage.getItem("qrStudioHistory") || "[]");
let toastTimer;

const fieldTemplates = {
  url: {hint:"Paste the website address you want to share.", fields:[["Website URL","url","https://example.com","full","url"]] },
  text: {hint:"Enter any message, note or information.", fields:[["Your text","textarea","Type your message here...","full","text"]] },
  wifi: {hint:"Let people connect to your Wi-Fi with one scan.", fields:[["Network name (SSID)","text","My Wi-Fi","full","ssid"],["Password","text","Wi-Fi password","full","password"],["Security","select","", "full","security",["WPA","WEP","nopass"]],["Hidden network?","select","","full","hidden",["No","Yes"]]]},
  vcard: {hint:"Create a shareable digital contact card.", fields:[["Full name","text","Your name","full","name"],["Phone number","tel","+91 98765 43210","half","phone"],["Email address","email","name@example.com","half","email"],["Organization","text","Company / organization","half","org"],["Website","url","https://example.com","half","website"]] },
  email: {hint:"Create a QR code that opens a pre-filled email.", fields:[["Email address","email","hello@example.com","full","email"],["Subject","text","Hello!","full","subject"],["Message","textarea","Write your message...","full","body"]] },
  phone: {hint:"Add a phone number to make calling easy.", fields:[["Phone number","tel","+91 98765 43210","full","phone"]] },
  sms: {hint:"Create a QR code that opens a pre-filled SMS.", fields:[["Phone number","tel","+91 98765 43210","full","phone"],["Message","textarea","Your message...","full","body"]] },
  location: {hint:"Share a place using coordinates or a Google Maps link.", fields:[["Google Maps URL or address","text","https://maps.google.com/?q=...","full","location"]] },
  whatsapp: {hint:"Create a WhatsApp chat link with an optional message.", fields:[["Phone number with country code","tel","919876543210","full","phone"],["Message (optional)","textarea","Hi! I would like to know more.","full","body"]] },
  upi: {hint:"Create a UPI payment QR code. Verify details before sharing.", fields:[["UPI ID","text","yourname@upi","full","vpa"],["Payee name","text","Your name","full","name"],["Amount (optional)","number","100","half","amount"],["Note (optional)","text","Payment for...","half","note"]] }
};

function renderFields(type) {
  const config = fieldTemplates[type];
  $("formHint").textContent = config.hint;
  $("dynamicFields").innerHTML = config.fields.map(([label,kind,placeholder,width,key,options]) => {
    const cls = width === "full" ? "field full" : "field";
    let control = "";
    if (kind === "textarea") control = `<textarea name="${key}" placeholder="${placeholder}" ${key==="text"?"required":""}></textarea>`;
    else if (kind === "select") control = `<select name="${key}">${options.map((v,i)=>`<option value="${v}">${key==="security"?(v==="nopass"?"No password":v):(v==="No"?"No":"Yes")}</option>`).join("")}</select>`;
    else control = `<input name="${key}" type="${kind}" placeholder="${placeholder}" ${key==="url"||key==="email"||key==="phone"||key==="ssid"||key==="name"||key==="vpa"||key==="location"?"required":""} ${key==="amount"?'min="0" step="0.01"':''}>`;
    return `<div class="${cls}"><label>${label}</label>${control}</div>`;
  }).join("");
  $("errorMsg").textContent = "";
}

function getValues() { return Object.fromEntries(new FormData($("qrForm")).entries()); }
function makePayload(v) {
  switch(currentType) {
    case "url": if(!v.url.trim()) throw new Error("Please enter some url."); return [v.text.trim(),"Url"];
    case "text": if(!v.text.trim()) throw new Error("Please enter some text."); return [v.text.trim(),"Text"];
    case "wifi": if(!v.ssid.trim()) throw new Error("Please enter your Wi-Fi network name."); return [`WIFI:T:${v.security};S:${v.ssid.replace(/[\\;,":]/g,"\\$&")};P:${(v.password||"").replace(/[\\;,":]/g,"\\$&")};H:${v.hidden==="Yes"?"true":"false"};;`,"Wi-Fi"];
    case "vcard": if(!v.name.trim()) throw new Error("Please enter a contact name."); return [`BEGIN:VCARD\nVERSION:3.0\nFN:${v.name}\nORG:${v.org||""}\nTEL:${v.phone||""}\nEMAIL:${v.email||""}\nURL:${v.website||""}\nEND:VCARD`,"Contact: "+v.name];
    case "email": if(!v.email.trim()) throw new Error("Please enter an email address."); return [`mailto:${v.email}?subject=${encodeURIComponent(v.subject||"")}&body=${encodeURIComponent(v.body||"")}`,"Email"];
    case "phone": if(!v.phone.trim()) throw new Error("Please enter a phone number."); return [`tel:${v.phone.trim()}`,"Phone: "+v.phone];
    case "sms": if(!v.phone.trim()) throw new Error("Please enter a phone number."); return [`sms:${v.phone}?body=${encodeURIComponent(v.body||"")}`,"SMS"];
    case "location": if(!v.location.trim()) throw new Error("Please enter a map link or location."); return [/^https?:\/\//i.test(v.location)?v.location:`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(v.location)}`,"Location"];
    case "whatsapp": {const n=v.phone.replace(/\D/g,"");if(n.length<8)throw new Error("Enter a valid phone number including country code.");return [`https://wa.me/${n}${v.body.trim()?"?text="+encodeURIComponent(v.body):""}`,"WhatsApp: "+n];}
    case "upi": if(!v.vpa.trim()||!v.name.trim())throw new Error("Enter both UPI ID and payee name."); return [`upi://pay?pa=${encodeURIComponent(v.vpa)}&pn=${encodeURIComponent(v.name)}${v.amount?`&am=${encodeURIComponent(v.amount)}`:""}&cu=INR${v.note?"&tn="+encodeURIComponent(v.note):""}`,"UPI: "+v.name];
  }
}
function options() { return {width:Number($("qrSize").value),height:Number($("qrSize").value),type:"canvas",data:currentPayload,image:logoData||undefined,margin:12,qrOptions:{errorCorrectionLevel:$("qrError").value},imageOptions:{hideBackgroundDots:true,imageSize:.28,margin:4},dotsOptions:{color:$("dotColor").value,type:$("dotStyle").value},backgroundOptions:{color:$("bgColor").value},cornersSquareOptions:{color:$("dotColor").value,type:"extra-rounded"},cornersDotOptions:{color:$("dotColor").value,type:"dot"}}; }
function drawQR() {
  if(!currentPayload) return;
  if(qrCode) qrCode.update(options());
  else {qrCode=new QRCodeStyling(options());$("qrPreview").innerHTML="";qrCode.append($("qrPreview"));}
  $("previewTitle").textContent=currentTitle;
  $("previewStatus").textContent="QR code generated successfully";
}
function showToast(message) {const t=$("toast");t.textContent=message;t.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove("show"),2400);}
function saveHistory() {
  qrCode.getRawData("png").then(blob=>{
    const reader=new FileReader();reader.onload=()=>{history.unshift({title:currentTitle,type:currentType,data:currentPayload,image:reader.result,date:new Date().toLocaleDateString()});history=history.slice(0,8);localStorage.setItem("qrStudioHistory",JSON.stringify(history));renderHistory();};
    reader.readAsDataURL(blob);
  }).catch(()=>{});
}
function renderHistory(){
  if(!history.length){$("historyList").innerHTML='<div class="history-empty">Your generated QR codes will show up here.</div>';return;}
  $("historyList").innerHTML=history.map((h,i)=>`<article class="history-card"><img src="${h.image}" alt="QR code preview"><div><strong title="${escapeHtml(h.title)}">${escapeHtml(h.title)}</strong><small>${h.type.toUpperCase()} · ${h.date}</small></div></article>`).join("");
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
$("typeGrid").addEventListener("click",e=>{const btn=e.target.closest(".type-btn");if(!btn)return;currentType=btn.dataset.type;document.querySelectorAll(".type-btn").forEach(b=>b.classList.toggle("selected",b===btn));renderFields(currentType);});
$("qrForm").addEventListener("submit",e=>{e.preventDefault();try{const result=makePayload(getValues());currentPayload=result[0];currentTitle=result[1];drawQR();saveHistory();showToast("Your QR code is ready!");}catch(err){$("errorMsg").textContent=err.message;}});
["dotColor","bgColor","qrSize","dotStyle","qrError"].forEach(id=>$(id).addEventListener("input",()=>{if(id==="dotColor")$("dotHex").textContent=$(id).value.toUpperCase();if(id==="bgColor")$("bgHex").textContent=$(id).value.toUpperCase();if(currentPayload)drawQR();}));
$("logoInput").addEventListener("change",e=>{const file=e.target.files[0];if(!file)return;if(file.size>2*1024*1024){showToast("Please choose an image under 2 MB.");e.target.value="";return;}const reader=new FileReader();reader.onload=()=>{logoData=reader.result;if(currentPayload)drawQR();showToast("Logo added.");};reader.readAsDataURL(file);});
async function download(extension){if(!currentPayload){showToast("Generate a QR code first.");return;}try{if(extension==="jpg"){const blob=await qrCode.getRawData("png");const img=new Image();const url=URL.createObjectURL(blob);img.onload=()=>{const canvas=document.createElement("canvas");canvas.width=img.width;canvas.height=img.height;const ctx=canvas.getContext("2d");ctx.fillStyle=$("bgColor").value;ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0);canvas.toBlob(b=>{downloadBlob(b,"qr-studio.jpg");URL.revokeObjectURL(url);},"image/jpeg",.95);};img.src=url;}else{const blob=await qrCode.getRawData(extension);downloadBlob(blob,`qr-studio.${extension}`);}showToast(`${extension.toUpperCase()} downloaded.`);}catch(e){showToast("Download failed. Please try again.");}}
function downloadBlob(blob,name){const a=document.createElement("a");const url=URL.createObjectURL(blob);a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$("downloadPng").addEventListener("click",()=>download("png"));$("downloadSvg").addEventListener("click",()=>download("svg"));$("downloadJpg").addEventListener("click",()=>download("jpg"));
$("copyImage").addEventListener("click",async()=>{if(!qrCode){showToast("Generate a QR code first.");return;}try{const blob=await qrCode.getRawData("png");await navigator.clipboard.write([new ClipboardItem({"image/png":blob})]);showToast("QR image copied.");}catch(e){showToast("Image copy is not supported in this browser.");}});
$("clearHistory").addEventListener("click",()=>{history=[];localStorage.removeItem("qrStudioHistory");renderHistory();showToast("History cleared.");});
$("themeToggle").addEventListener("click",()=>{document.body.classList.toggle("dark");$("themeToggle").textContent=document.body.classList.contains("dark")?"☀":"☾";localStorage.setItem("qrStudioTheme",document.body.classList.contains("dark")?"dark":"light");});
if(localStorage.getItem("qrStudioTheme")==="dark"){document.body.classList.add("dark");$("themeToggle").textContent="☀";}
$("year").textContent=new Date().getFullYear();
renderFields(currentType);renderHistory();
