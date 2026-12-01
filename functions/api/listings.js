const STAGING_URL = "https://qijahxokldkaqmjinfvy.supabase.co";
const MAX_BODY = 5 * 1024 * 1024;
const PROVINCES = new Set(["آذربایجان شرقی","آذربایجان غربی","اردبیل","اصفهان","البرز","ایلام","بوشهر","تهران","چهارمحال و بختیاری","خراسان جنوبی","خراسان رضوی","خراسان شمالی","خوزستان","زنجان","سمنان","سیستان و بلوچستان","فارس","قزوین","قم","کردستان","کرمان","کرمانشاه","کهگیلویه و بویراحمد","گلستان","گیلان","لرستان","مازندران","مرکزی","هرمزگان","همدان","یزد"]);
const DEFAULT_PAYMENT = { method:"manual_card_transfer", enabled:false, card_number:"", card_owner:"", instructions:"پس از واریز وجه، تصویر رسید و شماره پیگیری را ثبت کنید.", receipt_deadline_hours:24, gateway_enabled:false, gateway_provider:null };
const DEFAULT_TARIFF = { free_listing_quota:3, listing_price_toman:25000, listing_duration_days:30, packages:[] };

function json(data, status=200) {
  return new Response(JSON.stringify(data), { status, headers:{
    "Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store",
    "Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"GET, POST, OPTIONS",
    "Access-Control-Allow-Headers":"Content-Type, Authorization, Accept"
  }});
}
function fail(message,status=400){const e=new Error(message);e.status=status;return e;}
function clean(v,n=1500){return String(v??"").replace(/[\u0000-\u001f\u007f]/g,"").trim().slice(0,n);}
function digits(v){return String(v??"").replace(/[۰-۹]/g,c=>String("۰۱۲۳۴۵۶۷۸۹".indexOf(c))).replace(/[٠-٩]/g,c=>String("٠١٢٣٤٥٦٧٨٩".indexOf(c)));}
function validPhone(v){return /^\d{8,15}$/.test(digits(v).replace(/\D/g,""));}
function validNationalId(v){
  const x=digits(v); if(!/^\d{10}$/.test(x)||new Set(x).size===1)return false;
  const s=[...x.slice(0,9)].reduce((a,d,i)=>a+Number(d)*(10-i),0),r=s%11;
  return Number(x[9])===(r<2?r:11-r);
}
function qurl(base,path,params={}){const u=new URL(base+path);for(const [k,v] of Object.entries(params))if(v!==undefined&&v!==null&&v!=="")u.searchParams.set(k,String(v));return u;}
async function sb(env,method,path,{auth=null,publicRead=false,body=null,headers={},debugStage=null}={}){
  const base=String(env.SUPABASE_URL||"").replace(/\/$/,"");
  const pub=String(env.PUBLIC_SUPABASE_PUBLISHABLE_KEY||env.SUPABASE_PUBLISHABLE_KEY||"");
  const service=String(env.SUPABASE_SERVICE_ROLE_KEY||"");
  if(base!==STAGING_URL||!pub)throw fail("تنظیمات Supabase Staging کامل یا معتبر نیست.",503);
  const token=auth||(publicRead?pub:service);
  if(!token)throw fail("اعتبارنامه امن سرور تنظیم نشده است.",503);
  const h={apikey:publicRead?pub:(auth?pub:service),Authorization:"Bearer "+token,Accept:"application/json",...headers};
  if(body!==null)h["Content-Type"]="application/json";
  const response=await fetch(base+path,{method,headers:h,body:body===null?undefined:JSON.stringify(body),signal:AbortSignal.timeout(25000)});
  const raw=await response.text();let data=null;try{data=raw?JSON.parse(raw):null;}catch{}
  if(!response.ok){const message=data?.message||data?.details||data?.hint||("Supabase "+response.status);throw fail(debugStage?message+" [debug:"+debugStage+"]":message,response.status>=400&&response.status<500?response.status:502);}
  return data;
}
async function authUser(request,env){
  const auth=request.headers.get("Authorization")||"";
  if(!auth.startsWith("Bearer ")||auth.length>4096)throw fail("برای ادامه ابتدا وارد حساب کاربری شوید.",401);
  const user=await sb(env,"GET","/auth/v1/user",{auth});
  if(!user?.id)throw fail("نشست ورود معتبر نیست یا منقضی شده است؛ دوباره وارد شوید.",401);
  return {id:user.id,phone:user.phone||"",email:user.email||"",access_token:auth.slice(7)};
}
async function profileFor(user,env){
  const u=qurl(STAGING_URL,"/rest/v1/profiles",{id:"eq."+user.id,select:"id,full_name,mobile,email,username,province,city,address,national_id,is_active",limit:1});
  const rows=await sb(env,"GET",u.pathname+u.search,{auth:user.access_token})||[];
  return rows[0]||null;
}
async function requireComplete(user,env){
  const p=await profileFor(user,env);
  if(!p)throw fail("پروفایل حساب شما هنوز ایجاد نشده است.",409);
  if(p.is_active!==true)throw fail("حساب کاربری شما غیرفعال است.",403);
  if(clean(p.full_name,100).length<5||clean(p.username,24).length<3||clean(p.address,500).length<10||!validNationalId(p.national_id)||!PROVINCES.has(clean(p.province,80))||!clean(p.city,100))throw fail("برای ادامه، ابتدا اطلاعات پروفایل خود را کامل کنید.",409);
  return p;
}
async function roleFor(user,env){
  const u=qurl(STAGING_URL,"/rest/v1/user_roles",{user_id:"eq."+user.id,select:"role",limit:1});
  const rows=await sb(env,"GET",u.pathname+u.search,{auth:user.access_token})||[];
  return rows[0]?.role||"user";
}
async function requireRole(user,env,roles=["admin"]){
  await requireComplete(user,env);
  const role=await roleFor(user,env);
  if(!roles.includes(role))throw fail("این عملیات برای نقش کاربری شما مجاز نیست.",403);
  return role;
}
async function setting(env,key,auth=null,fallback={}){
  const u=qurl(STAGING_URL,"/rest/v1/zarinmah_site_settings",{setting_key:"eq."+key,select:"setting_value",limit:1});
  const rows=await sb(env,"GET",u.pathname+u.search,{auth,publicRead:!auth})||[];
  return rows[0]?.setting_value&&typeof rows[0].setting_value==="object"?{...fallback,...rows[0].setting_value}:fallback;
}
async function audit(user,env,target,action,oldValues={},newValues={}){
  await sb(env,"POST","/rest/v1/admin_audit_logs",{auth:user.access_token,body:{actor_user_id:user.id,target_user_id:target||user.id,action,old_values:oldValues,new_values:newValues,created_at:new Date().toISOString()},headers:{Prefer:"return=minimal"}});
}
function publicListing(x){
  const m=x.pricing_method,v=x.pricing_value;
  let price="قیمت اعلام نشده";
  if(m==="fixed"&&x.price!=null)price=Number(x.price).toLocaleString("en-US")+" تومان";
  else if(m==="percent"&&v!=null)price=Number(v)+"٪ بالاتر از تابلو";
  else if(m==="amount"&&v!=null)price=Number(v).toLocaleString("en-US")+" تومان بالاتر از تابلو";
  else if(m==="negotiable")price="توافقی";
  return {id:x.id,title:x.title,product_type:x.product_type,item_type:x.product_type,weight:x.weight,weight_unit:x.weight_unit==="soot"?"سوت":"گرم",karat:x.purity,purity:x.purity,province:x.province,city:x.city,description:x.description,pricing_method:m,pricing_value:v,price,photo_url:x.image_url,image_url:x.image_url,image_url_2:x.image_url_2,created_at:x.created_at,status:x.status};
}
async function proxyNative(request,env,path){
  const u=new URL(request.url);const target=new URL(path,u.origin);
  target.search=u.search;
  const headers=new Headers();for(const name of ["Authorization","Accept","Content-Type"])if(request.headers.has(name))headers.set(name,request.headers.get(name));
  return fetch(target.toString(),{method:request.method,headers,body:["GET","HEAD"].includes(request.method)?undefined:request.body});
}
async function readBody(request){
  const ct=request.headers.get("content-type")||"";
  if(ct.includes("multipart/form-data")){
    const fd=await request.formData();const fields={},files={};
    for(const [k,v] of fd.entries()){if(v&&typeof v.arrayBuffer==="function"&&v.name)files[k]=v;else fields[k]=String(v);}
    return {fields,files};
  }
  const raw=await request.text();if(raw.length>MAX_BODY)throw fail("حجم درخواست بیش از حد مجاز است.",413);
  if(!raw)return {fields:{},files:{}};
  try{const x=JSON.parse(raw);return {fields:x&&typeof x==="object"&&!Array.isArray(x)?x:{},files:{}};}catch{throw fail("ساختار درخواست معتبر نیست.");}
}
async function upload(env,user,bucket,path,file,allowed){
  if(!file||!file.size)throw fail("فایل الزامی انتخاب نشده است.");
  if(file.size>1536*1024)throw fail("حجم فایل نباید بیشتر از ۱٫۵ مگابایت باشد.");
  const type=String(file.type||"").toLowerCase();if(!allowed.includes(type))throw fail("فرمت فایل مجاز نیست.");
  const bytes=new Uint8Array(await file.arrayBuffer());
  const valid=type==="image/jpeg"?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:type==="image/png"?bytes.slice(0,8).join(",")==="137,80,78,71,13,10,26,10":type==="image/webp"?String.fromCharCode(...bytes.slice(0,4))==="RIFF"&&String.fromCharCode(...bytes.slice(8,12))==="WEBP":type==="application/pdf"?String.fromCharCode(...bytes.slice(0,5))==="%PDF-":false;
  if(!valid)throw fail("محتوای فایل معتبر نیست.");
  const base=STAGING_URL,encoded=path.split("/").map(encodeURIComponent).join("/");
  const res=await fetch(base+"/storage/v1/object/"+bucket+"/"+encoded,{method:"POST",headers:{apikey:env.PUBLIC_SUPABASE_PUBLISHABLE_KEY||env.SUPABASE_PUBLISHABLE_KEY,Authorization:"Bearer "+user.access_token,"Content-Type":type,"x-upsert":"false"},body:bytes});
  if(!res.ok)throw fail("بارگذاری فایل در فضای ذخیره‌سازی ناموفق بود.",502);
  return {path,url:bucket==="listing-images"?base+"/storage/v1/object/public/"+bucket+"/"+encoded:path,type};
}
async function deleteObject(env,user,bucket,path){
  if(!path)return;const encoded=path.split("/").map(encodeURIComponent).join("/");
  await fetch(STAGING_URL+"/storage/v1/object/"+bucket+"/"+encoded,{method:"DELETE",headers:{apikey:env.PUBLIC_SUPABASE_PUBLISHABLE_KEY||env.SUPABASE_PUBLISHABLE_KEY,Authorization:"Bearer "+user.access_token}});
}
async function getSiteSlogans(env,auth=null){
  const fallback={slogans:[{first:"درخشش طلا،",second:"با خیال آسوده"},{first:"زیبایی ماندگار،",second:"برای انتخابی هوشمندانه"},{first:"خرید و فروش طلا،",second:"شفاف و ساده"}],topline:"زرین ماه؛ انتخابی درخشان برای خرید و فروش طلا",duration:5,mode:"rotate"};
  return setting(env,"homepage_slogans",auth,fallback);
}
async function getPublicListings(env){
  const u=qurl(STAGING_URL,"/rest/v1/listings",{select:"id,title,product_type,weight,weight_unit,purity,province,city,description,pricing_method,pricing_value,price,image_url,image_url_2,created_at,status,deleted_at",status:"in.(published,sold)",deleted_at:"is.null",order:"created_at.desc",limit:100});
  const rows=await sb(env,"GET",u.pathname+u.search,{publicRead:true})||[];
  return {ok:true,listings:rows.map(publicListing)};
}
async function getAccount(user,env,request){return proxyNative(request,env,"/api/account-native");}
async function getProfile(user,env,request){return proxyNative(request,env,"/api/profile-native");}
async function getAdminMembers(user,env,q){
  await requireRole(user,env);const page=Math.max(1,Number(q.get("members_page")||1)||1),search=clean(q.get("members_search"),80),status=q.get("members_status")||"all",role=q.get("members_role")||"all",sort=q.get("members_sort")||"newest";
  const p={select:"id,full_name,mobile,province,city,address,national_id,is_active,created_at,updated_at",order:"created_at.desc",limit:10000};
  if(search)p.or="(full_name.ilike.*"+search+"*,mobile.ilike.*"+search+"*)";
  if(status==="active")p.is_active="eq.true";if(status==="inactive")p.is_active="eq.false";
  const u=qurl(STAGING_URL,"/rest/v1/profiles",p),members=await sb(env,"GET",u.pathname+u.search,{auth:user.access_token,debugStage:"admin_members.profiles"})||[];
  const ids=members.map(x=>x.id).filter(Boolean);let roles={},counts={};
  if(ids.length){
    const ru=qurl(STAGING_URL,"/rest/v1/user_roles",{select:"user_id,role",user_id:"in.("+ids.join(",")+")",limit:10000});
    const lr=qurl(STAGING_URL,"/rest/v1/listings",{select:"owner_user_id,status,deleted_at",owner_user_id:"in.("+ids.join(",")+")",limit:10000});
    const [rr,ll]=await Promise.all([sb(env,"GET",ru.pathname+ru.search,{auth:user.access_token,debugStage:"admin_members.user_roles"}),sb(env,"GET",lr.pathname+lr.search,{auth:user.access_token,debugStage:"admin_members.listings"})]);
    for(const x of rr||[])roles[x.user_id]=x.role||"user";
    for(const x of ll||[]){const id=x.owner_user_id;if(!counts[id])counts[id]={total:0,active:0,pending:0,published:0,sold:0,rejected:0,deleted:0};const c=counts[id];c.total++;if(x.deleted_at)c.deleted++;else{c.active++;if(c[x.status]!=null)c[x.status]++;}}
  }
  let rows=members.map(x=>({...x,role:roles[x.id]||"user",listing_counts:counts[x.id]||{total:0,active:0,pending:0,published:0,sold:0,rejected:0,deleted:0}}));
  if(role!=="all")rows=rows.filter(x=>x.role===role);
  const lf=q.get("members_listings")||"all";if(lf==="with")rows=rows.filter(x=>x.listing_counts.total);if(lf==="without")rows=rows.filter(x=>!x.listing_counts.total);
  if(sort==="most_listings")rows.sort((a,b)=>b.listing_counts.total-a.listing_counts.total);else rows.sort((a,b)=>sort==="oldest"?String(a.created_at).localeCompare(String(b.created_at)):String(b.created_at).localeCompare(String(a.created_at)));
  const total=rows.length,per=16;
  return {ok:true,members:rows.slice((page-1)*per,page*per),pagination:{page,per_page:per,total,total_pages:Math.max(1,Math.ceil(total/per)),search,status,role,listings:lf,sort}};
}
async function getAdminStorageUsage(user,env){
  await requireRole(user,env);
  const result=[],quota=1024**3;
  for(const bucket of ["listing-images","listing-invoices"]){
    let bytes=0,files=0,unknown=0,processed=0,truncated=false;
    const pending=[""],visited=new Set();
    while(pending.length&&!truncated){
      const prefix=pending.shift();if(visited.has(prefix))continue;visited.add(prefix);
      let offset=0;
      while(true){
        const objects=await sb(env,"POST","/storage/v1/object/list/"+bucket,{auth:user.access_token,body:{prefix,limit:1000,offset}})||[];
        if(!Array.isArray(objects))throw fail("پاسخ فهرست فایل‌های Storage معتبر نیست.",502);
        for(const item of objects){
          processed++;if(processed>10000){truncated=true;break;}
          const name=clean(item.name,1000);
          if(item.id==null){
            if(name&&!name.startsWith("/")&&!name.split("/").some(x=>!x||x==="."||x==="..")){const child=prefix+name.replace(/^\/+|\/+$/g,"")+"/";if(!visited.has(child))pending.push(child);}
            continue;
          }
          files++;const meta=item.metadata||{};let size=meta.size??meta.contentLength??meta.content_length??item.size;
          size=Number(size);if(!Number.isFinite(size)||size<0)unknown++;else bytes+=size;
        }
        if(truncated||objects.length<1000)break;
        offset+=1000;if(offset>=10000){truncated=true;break;}
      }
    }
    result.push({bucket,bytes,files,unknown_size_files:unknown,quota_bytes:quota,used_percent:Number((bytes/quota*100).toFixed(2)),truncated});
  }
  return {ok:true,storage:result,quota_bytes:quota};
}
async function getAdminPayments(user,env){
  await requireRole(user,env);
  const u=qurl(STAGING_URL,"/rest/v1/seller_payment_orders",{select:"*",order:"created_at.desc",limit:100});
  const rows=await sb(env,"GET",u.pathname+u.search,{auth:user.access_token})||[];
  const ids=[...new Set(rows.map(x=>x.user_id).filter(Boolean))];let profiles={};
  if(ids.length){const p=qurl(STAGING_URL,"/rest/v1/profiles",{id:"in.("+ids.join(",")+")",select:"id,full_name,mobile,username"});const ps=await sb(env,"GET",p.pathname+p.search,{auth:user.access_token})||[];for(const x of ps)profiles[x.id]=x;}
  const su=qurl(STAGING_URL,"/rest/v1/seller_subscriptions",{select:"id,user_id,package_code,package_name,price_toman,listing_limit,starts_at,ends_at,status,created_at,payment_order_id",order:"ends_at.desc",limit:200});
  const subscriptions=await sb(env,"GET",su.pathname+su.search,{auth:user.access_token})||[];
  return {ok:true,payments:rows.map(x=>({...x,customer:profiles[x.user_id]||{}})),subscriptions:subscriptions.map(x=>({...x,customer:profiles[x.user_id]||{}}))};
}
async function listingAction(user,env,data,owner=false){
  if(owner)await requireComplete(user,env);else await requireRole(user,env,["admin","listing_manager"]);
  const id=Number(data.listing_id);if(!Number.isSafeInteger(id)||id<1)throw fail("شناسه آگهی معتبر نیست.");
  const u=qurl(STAGING_URL,"/rest/v1/listings",{id:"eq."+id,select:"id,owner_user_id,status,deleted_at,payment_status"});
  const rows=await sb(env,"GET",u.pathname+u.search,{auth:user.access_token})||[];const item=rows[0];if(!item)throw fail("آگهی پیدا نشد.",404);
  if(owner&&item.owner_user_id!==user.id)throw fail("آگهی متعلق به حساب شما نیست.",403);
  const action=clean(data.listing_action,30);
  if(owner&&!["sold","delete"].includes(action))throw fail("عملیات آگهی معتبر نیست.");
  if(!owner&&!["publish","reject","sold","delete","restore"].includes(action))throw fail("عملیات مدیریتی آگهی معتبر نیست.");
  if(action==="publish"&&(item.status!=="pending"||item.deleted_at||item.payment_status==="awaiting_payment"))throw fail("فقط آگهی در انتظار و بدون بدهی قابل انتشار است.");
  if(action==="reject"&&(item.status!=="pending"||item.deleted_at))throw fail("فقط آگهی در انتظار بررسی قابل رد است.");
  if(action==="sold"&&(item.status!=="published"||item.deleted_at))throw fail("فقط آگهی منتشرشده را می‌توان فروش‌رفته کرد.");
  if(action==="delete"&&item.deleted_at)throw fail("این آگهی قبلاً حذف شده است.");
  if(action==="restore"&&!item.deleted_at)throw fail("این آگهی حذف نشده است.");
  const rpc=owner?"zarinmah_owner_set_listing_status":"zarinmah_admin_set_listing_status";
  const result=await sb(env,"POST","/rest/v1/rpc/"+rpc,{auth:user.access_token,body:{p_listing_id:id,p_action:action}});
  if(!result)throw fail("وضعیت آگهی به‌روزرسانی نشد.");
  return {ok:true,listing:result,message:"وضعیت آگهی به‌روزرسانی شد."};
}
async function savePurchase(data,user,env){
  const profile=await requireComplete(user,env),id=Number(data.listing_id);if(!Number.isSafeInteger(id))throw fail("شناسه آگهی معتبر نیست.");
  const u=qurl(STAGING_URL,"/rest/v1/listings",{id:"eq."+id,select:"id,title,product_type,status,deleted_at,owner_user_id,seller_mobile",limit:1});
  const rows=await sb(env,"GET",u.pathname+u.search,{auth:user.access_token})||[],item=rows[0];
  if(!item||item.status!=="published"||item.deleted_at)throw fail("این آگهی دیگر برای خرید در دسترس نیست.");
  if(item.owner_user_id===user.id)throw fail("برای آگهی خودتان نمی‌توانید درخواست خرید ثبت کنید.");
  const mobile=digits(user.phone||profile.mobile).replace(/\D/g,"");if(!validPhone(mobile))throw fail("شماره تماس تأییدشده حساب معتبر نیست.");
  if(mobile===digits(item.seller_mobile).replace(/\D/g,""))throw fail("شماره تماس خریدار و فروشنده نمی‌تواند یکسان باشد.");
  const duplicate=await sb(env,"GET","/rest/v1/purchase_requests?listing_id=eq."+id+"&buyer_mobile=eq."+mobile+"&status=in.(pending,forwarded)&select=id&limit=1",{auth:user.access_token})||[];
  if(duplicate.length)throw fail("درخواست قبلی شما برای این آگهی ثبت شده است.");
  const row={listing_id:id,buyer_user_id:user.id,buyer_name:profile.full_name,buyer_mobile:mobile,message:clean(data.message||"درخواست خرید از سایت زرین ماه",1000),status:"pending",created_at:new Date().toISOString(),updated_at:new Date().toISOString()};
  const result=await sb(env,"POST","/rest/v1/purchase_requests",{body:row,headers:{Prefer:"return=representation"}});
  if(!result?.[0])throw fail("ثبت درخواست خرید ناموفق بود.",502);
  return {ok:true,request_id:result[0].id,admin_notification_sent:false,message:"درخواست خرید ثبت شد. برای هماهنگی، منتظر بررسی مدیر بمانید."};
}
function htmlSafe(value){return String(value??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
async function telegramCall(env,method,payload){
  const token=String(env.TELEGRAM_BOT_TOKEN||"").trim();if(!token)return false;
  try{
    const response=await fetch("https://api.telegram.org/bot"+token+"/"+method,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),signal:AbortSignal.timeout(20000)});
    const data=await response.json().catch(()=>null);return response.ok&&data?.ok===true;
  }catch{return false;}
}
async function telegramInvoice(env,file,listingId){
  const token=String(env.TELEGRAM_BOT_TOKEN||"").trim();if(!token)return false;
  try{
    const form=new FormData();form.set("chat_id","8816884849");form.set("caption","🧾 فاکتور خصوصی آگهی "+listingId);form.set("document",file,file.name||"invoice");
    const response=await fetch("https://api.telegram.org/bot"+token+"/sendDocument",{method:"POST",body:form,signal:AbortSignal.timeout(30000)});
    const data=await response.json().catch(()=>null);return response.ok&&data?.ok===true;
  }catch{return false;}
}
async function notifyTelegramListing(env,listing,invoiceSent){
  const labels={fixed:"قیمت ثابت",percent:"درصد بالاتر از تابلو",amount:"مبلغ بالاتر از تابلو",negotiable:"توافقی"};
  const text="🆕 <b>آگهی جدید از سایت زرین ماه</b>\n\n"+
    "🆔 آگهی: <code>"+listing.id+"</code>\n"+
    "👤 فروشنده: "+htmlSafe(listing.seller_name)+"\n"+
    "📞 تماس: <code>"+htmlSafe(listing.seller_mobile)+"</code>\n"+
    "💎 کالا: "+htmlSafe(listing.product_type)+"\n"+
    "⚖️ وزن: "+htmlSafe(listing.weight)+" "+htmlSafe(listing.weight_unit==="soot"?"سوت":"گرم")+"\n"+
    "🔎 عیار: "+htmlSafe(listing.purity||"ثبت نشده")+"\n"+
    "📍 محل: "+htmlSafe(listing.province)+"، "+htmlSafe(listing.city)+"\n"+
    "💰 روش قیمت‌گذاری: "+labels[listing.pricing_method]+"\n"+
    "📝 توضیحات: "+htmlSafe(listing.description)+"\n\n"+
    "🧾 ارسال فاکتور به مدیر: "+(invoiceSent?"موفق":"ناموفق")+"\n⚠️ تا تأیید مدیر، آگهی عمومی نمی‌شود.";
  const keyboard={inline_keyboard:[[{text:"✅ تأیید و انتشار",callback_data:"approve_web:"+listing.id},{text:"❌ رد آگهی",callback_data:"reject_web:"+listing.id}]]};
  if(listing.image_url){
    const sent=await telegramCall(env,"sendPhoto",{chat_id:"8816884849",photo:listing.image_url,caption:text.slice(0,1000),parse_mode:"HTML",reply_markup:keyboard});
    if(sent)return true;
  }
  return telegramCall(env,"sendMessage",{chat_id:"8816884849",text,parse_mode:"HTML",reply_markup:keyboard,disable_web_page_preview:true});
}
async function createListing(user,env,fields,files){
  const profile=await requireComplete(user,env);
  const sellerMobile=digits(user.phone||profile.mobile).replace(/\D/g,"");
  if(!validPhone(sellerMobile))throw fail("شماره تماس معتبر در پروفایل ثبت نشده است.");
  const submittedPhone=digits(fields.sellerPhone||"").replace(/\D/g,"");
  if(submittedPhone&&submittedPhone!==sellerMobile)throw fail("شماره تماس آگهی باید با شماره تأییدشده حساب یکسان باشد.");
  const photo=files.sellerPhoto||files.photo,invoice=files.sellerInvoice||files.invoice;
  if(!photo||!invoice)throw fail("عکس محصول و فاکتور فروش الزامی هستند.");
  const category=clean(fields.sellerItem,40),jewelry={"انگشتر":"انگشتر طلا","گوشواره":"گوشواره طلا","النگو":"النگو طلا","زنجیر":"زنجیر طلا","گردنبند":"گردنبند طلا","دستبند":"دستبند طلا","پابند":"پابند طلا","آویز":"آویز طلا","سایر زیورآلات":"زیورآلات طلا"},coins={"تمام سکه امامی":"سکه تمام امامی","تمام سکه بهار آزادی":"سکه تمام بهار آزادی","نیم سکه":"نیم‌سکه","ربع سکه":"ربع‌سکه","سکه یک گرمی بانک مرکزی":"سکه یک گرمی بانک مرکزی","سایر سکه‌ها":"سایر سکه‌ها"};
  let product="",unit="gram",weightRaw=fields.sellerWeight||"";
  if(category==="jewelry"){product=jewelry[clean(fields.jewelryType,80)];if(!product)throw fail("نوع زیورآلات را انتخاب کنید.");}
  else if(category==="coin"){product=coins[clean(fields.coinType,80)];if(!product)throw fail("نوع سکه را انتخاب کنید.");}
  else if(category==="parsian"){product="سکه پارسیان";unit="soot";weightRaw=digits(fields.parsianWeight||"");}
  else if(category==="melted")product="طلای آب‌شده";else throw fail("دسته‌بندی محصول معتبر نیست.");
  const weight=Number(digits(weightRaw).replace(/[٫٬,]/g,"."));if(!Number.isFinite(weight)||weight<=0)throw fail("وزن محصول معتبر وارد کنید.");
  const province=clean(fields.province,80),city=clean(fields.city,100),description=clean(fields.sellerDescription,2000);
  if(!PROVINCES.has(province)||!city||description.length<3)throw fail("استان، شهر و توضیحات محصول الزامی هستند.");
  if(String(fields.invoiceConfirm||"")!=="on"&&String(fields.invoiceConfirm)!=="true")throw fail("تأیید داشتن فاکتور معتبر الزامی است.");
  const method=clean(fields.pricingMethod,20);let price=null,value=null;
  if(method==="fixed"){price=Number(digits(fields.fixedPrice));if(!Number.isSafeInteger(price)||price<=0)throw fail("قیمت ثابت معتبر وارد کنید.");}
  else if(method==="percent"){value=Number(digits(fields.pricePercent).replace("٫","."));if(!Number.isFinite(value)||value<0||value>100)throw fail("درصد قیمت‌گذاری معتبر نیست.");}
  else if(method==="amount"){value=Number(digits(fields.priceAmount));if(!Number.isSafeInteger(value)||value<=0)throw fail("مبلغ بالاتر از تابلو معتبر نیست.");}
  else if(method!=="negotiable")throw fail("روش قیمت‌گذاری را انتخاب کنید.");
  const id=crypto.randomUUID(),photoExt=photo.type==="image/png"?"png":photo.type==="image/webp"?"webp":"jpg",invoiceExt=invoice.type==="application/pdf"?"pdf":invoice.type==="image/png"?"png":invoice.type==="image/webp"?"webp":"jpg";
  let photoObj=null,photo2Obj=null,invoiceObj=null;
  try{
    photoObj=await upload(env,user,"listing-images","website/"+id+"."+photoExt,photo,["image/jpeg","image/png","image/webp"]);
    if(files.sellerPhoto2){const second=files.sellerPhoto2,ext=second.type==="image/png"?"png":second.type==="image/webp"?"webp":"jpg";photo2Obj=await upload(env,user,"listing-images","website/"+crypto.randomUUID()+"."+ext,second,["image/jpeg","image/png","image/webp"]);}
    invoiceObj=await upload(env,user,"listing-invoices","website/"+id+"."+invoiceExt,invoice,["image/jpeg","image/png","image/webp","application/pdf"]);
    const payload={owner_user_id:user.id,title:clean(fields.title,150)||product,product_type:product,weight,weight_unit:unit,purity:clean(fields.sellerKarat,60)||null,province,city,description,pricing_method:method,pricing_value:value,price,image_url:photoObj.url,image_url_2:photo2Obj?.url||null,invoice_path:invoiceObj.path,status:"pending", seller_name:profile.full_name,seller_mobile:sellerMobile};
    const created=await sb(env,"POST","/rest/v1/rpc/zarinmah_create_seller_listing",{auth:user.access_token,body:{p_listing:payload}});
    if(!created?.listing?.id)throw fail("ثبت آگهی در پایگاه داده ناموفق بود.",502);
    if(created.payment_required===true){
      const payment=await setting(env,"seller_payment_config",user.access_token,DEFAULT_PAYMENT);
      return {ok:true,id:created.listing.id,status:"pending",payment_required:true,payment_order:created.payment_order||null,payment_config:{method:"manual_card_transfer",card_number:payment.card_number||"",card_owner:payment.card_owner||"",instructions:payment.instructions||DEFAULT_PAYMENT.instructions,receipt_deadline_hours:payment.receipt_deadline_hours||24},message:"آگهی ذخیره شد؛ پس از ثبت رسید پرداخت در صف بررسی قرار می‌گیرد.",admin_notification_sent:false,invoice_sent:false};
    }
    const listing={id:created.listing.id,seller_name:profile.full_name,seller_mobile:sellerMobile,product_type:product,weight,weight_unit:unit,purity:payload.purity,province,city,description,pricing_method:method,image_url:photoObj.url};
    const invoiceSent=await telegramInvoice(env,invoice,listing.id);
    const notified=await notifyTelegramListing(env,listing,invoiceSent);
    return {ok:true,id:listing.id,status:"pending",payment_required:false,payment_order:null,message:"آگهی ثبت شد و در انتظار بررسی مدیر است. اگر پیام مدیر ارسال نشد، آگهی را دوباره ثبت نکنید.",admin_notification_sent:notified,invoice_sent:invoiceSent};
  }catch(e){if(invoiceObj)await deleteObject(env,user,"listing-invoices",invoiceObj.path).catch(()=>{});if(photo2Obj)await deleteObject(env,user,"listing-images",photo2Obj.path).catch(()=>{});if(photoObj)await deleteObject(env,user,"listing-images",photoObj.path).catch(()=>{});throw e;}
}
async function editListing(user,env,fields,files){
  const profile=await requireComplete(user,env);
  const id=Number(fields.listing_id);
  if(!Number.isSafeInteger(id)||id<1)throw fail("شناسه آگهی معتبر نیست.");
  const current=await sb(env,"GET","/rest/v1/listings?id=eq."+id+"&owner_user_id=eq."+user.id+"&select=id,owner_user_id,status,deleted_at,image_url,image_url_2,invoice_path&limit=1",{auth:user.access_token})||[];
  const old=current[0];
  if(!old||old.deleted_at||old.status!=="pending")throw fail("فقط آگهی در انتظار بررسی و متعلق به حساب شما قابل ویرایش است.",409);
  if(String(fields.invoiceConfirm||"")!=="on"&&String(fields.invoiceConfirm)!=="true")throw fail("تأیید داشتن فاکتور معتبر الزامی است.");
  const category=clean(fields.sellerItem,40);
  const jewelry={"انگشتر":"انگشتر طلا","گوشواره":"گوشواره طلا","النگو":"النگو طلا","زنجیر":"زنجیر طلا","گردنبند":"گردنبند طلا","دستبند":"دستبند طلا","پابند":"پابند طلا","آویز":"آویز طلا","سایر زیورآلات":"زیورآلات طلا"};
  const coins={"تمام سکه امامی":"سکه تمام امامی","تمام سکه بهار آزادی":"سکه تمام بهار آزادی","نیم سکه":"نیم‌سکه","ربع سکه":"ربع‌سکه","سکه یک گرمی بانک مرکزی":"سکه یک گرمی بانک مرکزی","سایر سکه‌ها":"سایر سکه‌ها"};
  let product="",unit="gram",weightRaw=fields.sellerWeight||"";
  if(category==="jewelry"){product=jewelry[clean(fields.jewelryType,80)];if(!product)throw fail("نوع زیورآلات را انتخاب کنید.");}
  else if(category==="coin"){product=coins[clean(fields.coinType,80)];if(!product)throw fail("نوع سکه را انتخاب کنید.");}
  else if(category==="parsian"){product="سکه پارسیان";unit="soot";weightRaw=digits(fields.parsianWeight||"");}
  else if(category==="melted")product="طلای آب‌شده";else throw fail("دسته‌بندی محصول معتبر نیست.");
  const weight=Number(digits(weightRaw).replace(/[٫٬,]/g,"."));if(!Number.isFinite(weight)||weight<=0)throw fail("وزن محصول معتبر وارد کنید.");
  const province=clean(fields.province,80),city=clean(fields.city,100),description=clean(fields.sellerDescription,2000);
  if(!PROVINCES.has(province)||!city||description.length<3)throw fail("استان، شهر و توضیحات محصول الزامی هستند.");
  const method=clean(fields.pricingMethod,20);let price=null,value=null;
  if(method==="fixed"){price=Number(digits(fields.fixedPrice));if(!Number.isSafeInteger(price)||price<=0)throw fail("قیمت ثابت معتبر وارد کنید.");}
  else if(method==="percent"){value=Number(digits(fields.pricePercent).replace("٫","."));if(!Number.isFinite(value)||value<0||value>100)throw fail("درصد قیمت‌گذاری معتبر نیست.");}
  else if(method==="amount"){value=Number(digits(fields.priceAmount));if(!Number.isSafeInteger(value)||value<=0)throw fail("مبلغ بالاتر از تابلو معتبر نیست.");}
  else if(method!=="negotiable")throw fail("روش قیمت‌گذاری را انتخاب کنید.");
  const photo=files.sellerPhoto||files.photo,photo2=files.sellerPhoto2,invoice=files.sellerInvoice||files.invoice;
  let newPhoto=null,newPhoto2=null,newInvoice=null;
  try{
    const payload={title:clean(fields.title,150)||product,product_type:product,weight,weight_unit:unit,purity:clean(fields.sellerKarat,60)||null,province,city,description,pricing_method:method,pricing_value:value,price,updated_at:new Date().toISOString()};
    if(photo){const ext=photo.type==="image/png"?"png":photo.type==="image/webp"?"webp":"jpg";newPhoto=await upload(env,user,"listing-images","website/"+crypto.randomUUID()+"."+ext,photo,["image/jpeg","image/png","image/webp"]);payload.image_url=newPhoto.url;}
    if(photo2){const ext=photo2.type==="image/png"?"png":photo2.type==="image/webp"?"webp":"jpg";newPhoto2=await upload(env,user,"listing-images","website/"+crypto.randomUUID()+"."+ext,photo2,["image/jpeg","image/png","image/webp"]);payload.image_url_2=newPhoto2.url;}
    if(invoice){const ext=invoice.type==="application/pdf"?"pdf":invoice.type==="image/png"?"png":invoice.type==="image/webp"?"webp":"jpg";newInvoice=await upload(env,user,"listing-invoices","website/"+crypto.randomUUID()+"."+ext,invoice,["image/jpeg","image/png","image/webp","application/pdf"]);payload.invoice_path=newInvoice.path;}
    const saved=await sb(env,"PATCH","/rest/v1/listings?id=eq."+id+"&owner_user_id=eq."+user.id+"&status=eq.pending&deleted_at=is.null",{body:payload,headers:{Prefer:"return=representation"}});
    if(!saved?.length)throw fail("ذخیره ویرایش انجام نشد؛ وضعیت آگهی را تازه‌سازی کنید.",409);
    return {ok:true,id,status:"pending",message:"ویرایش آگهی ذخیره شد و برای بررسی مدیر باقی ماند.",admin_notification_sent:false,invoice_sent:false};
  }catch(e){
    if(newInvoice)await deleteObject(env,user,"listing-invoices",newInvoice.path).catch(()=>{});
    if(newPhoto)await deleteObject(env,user,"listing-images",newPhoto.path).catch(()=>{});
    if(newPhoto2)await deleteObject(env,user,"listing-images",newPhoto2.path).catch(()=>{});
    throw e;
  }
}
async function postAction(request,env,user,fields,files){
  const a=fields.action;
  if(a==="mark_notification_read"||a==="mark_all_notifications_read"){
    await requireComplete(user,env);
    const patch={read_at:new Date().toISOString()};
    const path=a==="mark_all_notifications_read"
      ? "/rest/v1/user_notifications?recipient_user_id=eq."+user.id+"&read_at=is.null"
      : "/rest/v1/user_notifications?id=eq."+Number(fields.notification_id)+"&recipient_user_id=eq."+user.id;
    await sb(env,"PATCH",path,{auth:user.access_token,body:patch,headers:{Prefer:"return=minimal"}});
    return json({ok:true});
  }
  if(a==="track_site_visit"){
    const visitor=clean(fields.visitor_id,64),session=clean(fields.session_id,64);
    if(!/^[0-9a-f-]{36}$/i.test(visitor)||!/^[0-9a-f-]{36}$/i.test(session))throw fail("شناسه بازدید معتبر نیست.");
    const path=clean(fields.path||"/",200).split("?")[0].split("#")[0];
    await sb(env,"POST","/rest/v1/site_visit_events",{publicRead:true,body:{visitor_id:visitor,session_id:session,path:/^\/[A-Za-z0-9/_-]{0,180}$/.test(path)?path:"/"},headers:{Prefer:"resolution=ignore-duplicates,return=minimal"}});
    return json({ok:true},202);
  }
  if(a==="complete_profile"){
    const target=new URL("/api/profile-native",new URL(request.url).origin);
    return fetch(target,{method:"POST",headers:{Authorization:request.headers.get("Authorization")||"","Content-Type":"application/json"},body:JSON.stringify(fields)});
  }
  if(a==="admin_listing_action")return json(await listingAction(user,env,fields,false));
  if(a==="owner_listing_action")return json(await listingAction(user,env,fields,true));
  if(a==="purchase")return json(await savePurchase(fields,user,env),201);
  if(a==="edit_listing")return json(await editListing(user,env,fields,files));
  if(a==="create_purchase_payment")throw fail("پرداخت برای نمایش اطلاعات فروشنده در مدل فعلی زرین ماه فعال نیست؛ درخواست خرید را ثبت کنید.",410);
  if(a==="create_seller_package_order"){
    await requireComplete(user,env);const result=await sb(env,"POST","/rest/v1/rpc/zarinmah_create_seller_package_order",{auth:user.access_token,body:{p_package_code:clean(fields.package_code,32).toLowerCase()}});
    if(!result?.id)throw fail("ایجاد سفارش اشتراک ناموفق بود.",502);
    return json({ok:true,payment_order:result,message:"سفارش اشتراک ایجاد شد؛ پس از واریز، رسید را ثبت کنید."},201);
  }
  if(a==="admin_payment_settings_save"||a==="admin_tariff_settings_save"){
    await requireRole(user,env);
    const key=a==="admin_payment_settings_save"?"seller_payment_config":"seller_tariff_config";
    let value;
    if(key==="seller_payment_config"){
      const card=digits(fields.card_number).replace(/\D/g,""),deadline=Number(digits(fields.receipt_deadline_hours||24)),enabled=["1","true","on","yes"].includes(String(fields.enabled).toLowerCase());
      if(card&& !/^\d{16}$/.test(card))throw fail("شماره کارت باید ۱۶ رقم باشد.");
      if(!Number.isInteger(deadline)||deadline<1||deadline>168)throw fail("مهلت ارسال رسید باید بین ۱ تا ۱۶۸ ساعت باشد.");
      if(enabled&&(!/^\d{16}$/.test(card)||clean(fields.card_owner,100).length<3))throw fail("شماره کارت و نام صاحب کارت را کامل کنید.");
      value={...DEFAULT_PAYMENT,enabled,card_number:card,card_owner:clean(fields.card_owner,100),instructions:clean(fields.instructions,700)||DEFAULT_PAYMENT.instructions,receipt_deadline_hours:deadline};
    }else{
      const old=await setting(env,key,user.access_token,DEFAULT_TARIFF);
      const quota=Number(digits(fields.free_listing_quota)),price=Number(digits(fields.listing_price_toman)),days=Number(digits(fields.listing_duration_days));
      if(!Number.isInteger(quota)||quota<0||quota>100||!Number.isSafeInteger(price)||price<0||price>1e9||!Number.isInteger(days)||days<1||days>365)throw fail("مقادیر تعرفه معتبر نیست.");
      let packages=old.packages||[];if(fields.packages_json){try{packages=JSON.parse(fields.packages_json);}catch{throw fail("فهرست طرح‌های اشتراک معتبر نیست.");}}
      value={...old,free_listing_quota:quota,listing_price_toman:price,listing_duration_days:days,packages};
    }
    const old=await setting(env,key,user.access_token,{});
    await sb(env,"POST","/rest/v1/zarinmah_site_settings?on_conflict=setting_key",{auth:user.access_token,body:{setting_key:key,setting_value:value,updated_by:user.id,updated_at:new Date().toISOString()},headers:{Prefer:"resolution=merge-duplicates,return=minimal"}});
    await audit(user,env,user.id,key+"_update",{value:old},{value});
    return json({ok:true,message:"تنظیمات با موفقیت ذخیره شد."});
  }
  if(a==="admin_site_slogans_save"){
    await requireRole(user,env);let slogans;try{slogans=JSON.parse(fields.slogans_json||"[]");}catch{throw fail("فهرست شعارها معتبر نیست.");}
    if(!Array.isArray(slogans)||slogans.length>12)throw fail("فهرست شعارها معتبر نیست.");
    const value={slogans:slogans.map(x=>({first:clean(x.first,100),second:clean(x.second,100)})),topline:clean(fields.topline,180),duration:Math.max(3,Math.min(20,Number(fields.duration)||5)),mode:fields.mode==="random"?"random":"rotate"};
    await sb(env,"POST","/rest/v1/zarinmah_site_settings?on_conflict=setting_key",{auth:user.access_token,body:{setting_key:"homepage_slogans",setting_value:value,updated_by:user.id,updated_at:new Date().toISOString()},headers:{Prefer:"resolution=merge-duplicates,return=minimal"}});
    return json({ok:true,message:"شعارهای صفحه اصلی ذخیره شدند."});
  }
  if(a==="admin_member_role_update"){
    await requireRole(user,env);const id=clean(fields.member_id,80),next=clean(fields.role,40);
    if(!/^[0-9a-f-]{36}$/i.test(id)||id===user.id||!["user","listing_manager"].includes(next))throw fail("شناسه عضو یا نقش جدید معتبر نیست.");
    const old=await sb(env,"GET","/rest/v1/user_roles?user_id=eq."+id+"&select=role&limit=1",{auth:user.access_token})||[];
    if(old[0]?.role==="admin")throw fail("نقش مدیر کل قابل تغییر نیست.");
    const result=old.length?await sb(env,"PATCH","/rest/v1/user_roles?user_id=eq."+id+"&role=neq.admin",{auth:user.access_token,body:{role:next},headers:{Prefer:"return=representation"}}):await sb(env,"POST","/rest/v1/user_roles",{auth:user.access_token,body:{user_id:id,role:next},headers:{Prefer:"return=representation"}});
    if(!result?.length)throw fail("تغییر نقش ذخیره نشد؛ ممکن است محدودیت نقش در دیتابیس مانع شده باشد.",409);
    await audit(user,env,id,"member_role_update",{role:old[0]?.role||"user"},{role:next});
    return json({ok:true,changed:true,old_role:old[0]?.role||"user",new_role:next,message:"نقش عضو به‌روزرسانی شد."});
  }
  if(a==="admin_member_update"){
    await requireRole(user,env);const id=clean(fields.member_id,80),name=clean(fields.full_name,100),active=fields.is_active===true||fields.is_active==="true";
    if(!/^[0-9a-f-]{36}$/i.test(id)||name.split(/\s+/).length<2)throw fail("اطلاعات عضو معتبر نیست.");
    if(id===user.id&&!active)throw fail("نمی‌توانید حساب خودتان را غیرفعال کنید.");
    const result=await sb(env,"PATCH","/rest/v1/profiles?id=eq."+id,{auth:user.access_token,body:{full_name:name,updated_at:new Date().toISOString()},headers:{Prefer:"return=representation"}});
    if(!result?.length)throw fail("عضو پیدا نشد.");
    await sb(env,"POST","/rest/v1/rpc/zarinmah_admin_set_member_active",{auth:user.access_token,body:{p_member_id:id,p_is_active:active}});
    return json({ok:true,member:result[0],message:"اطلاعات عضو به‌روزرسانی شد."});
  }
  if(a==="admin_seller_subscription_action"){
    await requireRole(user,env);const result=await sb(env,"POST","/rest/v1/rpc/zarinmah_admin_manage_seller_subscription",{auth:user.access_token,body:{p_subscription_id:Number(fields.subscription_id),p_action:fields.subscription_action,p_days:Number(fields.days||30)}});
    if(!result)throw fail("به‌روزرسانی اشتراک ناموفق بود.");return json({ok:true,subscription:result,message:"اشتراک به‌روزرسانی شد."});
  }
  if(a==="admin_payment_review"){
    await requireRole(user,env);const result=await sb(env,"POST","/rest/v1/rpc/zarinmah_admin_review_seller_payment",{auth:user.access_token,body:{p_order_id:Number(fields.payment_order_id),p_action:fields.review_action,p_rejection_reason:clean(fields.rejection_reason,500)}});
    if(!result)throw fail("ثبت نتیجه بررسی پرداخت ناموفق بود.");return json({ok:true,payment_order:result,message:"نتیجه بررسی پرداخت ثبت شد."});
  }
  if(a==="submit_payment_receipt"){
    await requireComplete(user,env);const file=files.payment_receipt;if(!file)throw fail("تصویر یا فایل رسید پرداخت را انتخاب کنید.");
    const id=Number(fields.payment_order_id),amount=Number(digits(fields.amount_toman));if(!Number.isSafeInteger(id)||!Number.isSafeInteger(amount))throw fail("شناسه سفارش یا مبلغ معتبر نیست.");
    const rows=await sb(env,"GET","/rest/v1/seller_payment_orders?id=eq."+id+"&user_id=eq."+user.id+"&select=id,amount_toman,status,receipt_path&limit=1",{auth:user.access_token})||[],order=rows[0];
    if(!order||!["awaiting_receipt","rejected"].includes(order.status)||amount!==Number(order.amount_toman))throw fail("سفارش پرداخت معتبر نیست یا مبلغ مطابقت ندارد.");
    const obj=await upload(env,user,"payment-receipts",user.id+"/"+id+"-"+crypto.randomUUID()+".bin",file,["image/jpeg","image/png","image/webp","application/pdf"]);
    const result=await sb(env,"POST","/rest/v1/rpc/zarinmah_submit_payment_receipt",{auth:user.access_token,body:{p_order_id:id,p_amount_toman:amount,p_payer_name:clean(fields.payer_name,100),p_tracking_code:clean(fields.tracking_code,100),p_receipt_path:obj.path}});
    return json({ok:true,payment_order:result,message:"رسید دریافت شد و پس از بررسی مدیر نتیجه اعلام می‌شود."});
  }
  if(a==="seller_purchase_action"){
    await requireComplete(user,env);
    const requestId=Number(fields.request_id),decision=clean(fields.request_action,20);
    if(!Number.isSafeInteger(requestId)||requestId<1||!["approve","reject"].includes(decision))throw fail("شناسه یا عملیات درخواست معتبر نیست.");
    const requests=await sb(env,"GET","/rest/v1/purchase_requests?id=eq."+requestId+"&select=id,listing_id,status,buyer_user_id&limit=1")||[];
    const purchaseRequest=requests[0];if(!purchaseRequest||purchaseRequest.status!=="pending")throw fail("درخواست پیدا نشد یا قبلاً بررسی شده است.",409);
    const listings=await sb(env,"GET","/rest/v1/listings?id=eq."+purchaseRequest.listing_id+"&select=id,owner_user_id,status,deleted_at&limit=1")||[];
    const listing=listings[0];if(!listing||listing.owner_user_id!==user.id)throw fail("این درخواست متعلق به آگهی شما نیست.",403);
    if(listing.status!=="published"||listing.deleted_at)throw fail("آگهی دیگر برای فروش فعال نیست.",409);
    const now=new Date().toISOString();
    const patch=decision==="approve"
      ? {status:"approved",seller_approved_at:now,expires_at:null,updated_at:now}
      : {status:"rejected",rejection_reason_code:clean(fields.rejection_reason_code,60)||null,rejection_reason_label:clean(fields.rejection_reason_label,500)||null,rejection_reason_text:clean(fields.rejection_reason_text,500)||null,updated_at:now};
    const updated=await sb(env,"PATCH","/rest/v1/purchase_requests?id=eq."+requestId+"&status=eq.pending",{body:patch,headers:{Prefer:"return=representation"}});
    if(!updated?.length)throw fail("ثبت پاسخ فروشنده انجام نشد؛ درخواست ممکن است هم‌زمان تغییر کرده باشد.",409);
    return json({ok:true,request:updated[0],message:decision==="approve"?"درخواست خرید تأیید شد؛ اطلاعات تماس شما برای خریدار نمایش داده می‌شود.":"درخواست خرید رد شد."});
  }
  if(a==="admin_purchase_action"){
    await requireRole(user,env);if(fields.request_action!=="forward")throw fail("عملیات درخواست خرید معتبر نیست.");
    const result=await sb(env,"PATCH","/rest/v1/purchase_requests?id=eq."+Number(fields.request_id)+"&status=eq.pending",{body:{status:"forwarded",updated_at:new Date().toISOString()},headers:{Prefer:"return=representation"}});
    if(!result?.length)throw fail("درخواست پیدا نشد یا قبلاً بررسی شده است.");return json({ok:true,request:result[0],message:"درخواست به وضعیت بررسی‌شده تغییر کرد."});
  }
  if(a==="admin_banner_save"||a==="admin_banner_delete"){
    const target=new URL("/api/banners-native",new URL(request.url).origin);
    const headers=new Headers({Authorization:request.headers.get("Authorization")||""});
    if(a==="admin_banner_delete") {
      headers.set("Content-Type","application/json");
      return fetch(target,{method:"DELETE",headers,body:JSON.stringify({banner_id:fields.banner_id})});
    }
    const form=new FormData();
    for(const [key,value] of Object.entries(fields)) form.set(key,String(value));
    for(const [key,file] of Object.entries(files)) form.set(key,file,file.name);
    return fetch(target,{method:"POST",headers,body:form});
  }
  if(files.sellerPhoto||files.photo||files.sellerInvoice||files.invoice)return json(await createListing(user,env,fields,files),201);
  throw fail("این عملیات در نسخه فعلی API پشتیبانی نمی‌شود: "+clean(a,60),400);
}
async function getAction(request,env,user,q){
  const a=q.get("action");
  if(a==="profile")return getProfile(user,env,request);
  if(a==="account")return getAccount(user,env,request);
  if(a==="site_slogans")return json({ok:true,settings:await getSiteSlogans(env)});
  if(a==="admin_site_slogans"){await requireRole(user,env);return json({ok:true,settings:await getSiteSlogans(env,user.access_token)});}
  if(a==="banners"||a==="admin_banners"){const u=new URL("/api/banners-native",new URL(request.url).origin);if(a==="admin_banners")u.searchParams.set("admin","1");return fetch(u,{headers:{Authorization:request.headers.get("Authorization")||""}});}
  if(a==="admin_dashboard_stats"){await requireRole(user,env);const stats=await sb(env,"POST","/rest/v1/rpc/zarinmah_admin_dashboard_stats",{auth:user.access_token,body:{}});return json({ok:true,stats});}
  if(a==="admin_payment_settings"){await requireRole(user,env);return json({ok:true,payment:await setting(env,"seller_payment_config",user.access_token,DEFAULT_PAYMENT),tariff:await setting(env,"seller_tariff_config",user.access_token,DEFAULT_TARIFF)});}
  if(a==="admin_payments")return json(await getAdminPayments(user,env));
  if(a==="admin_members")return json(await getAdminMembers(user,env,q));
  if(a==="admin_member_audit"){await requireRole(user,env);const id=clean(q.get("member_id"),80);if(!/^[0-9a-f-]{36}$/i.test(id))throw fail("شناسه عضو معتبر نیست.");const rows=await sb(env,"GET","/rest/v1/admin_audit_logs?select=id,actor_user_id,target_user_id,action,old_values,new_values,created_at&target_user_id=eq."+id+"&order=created_at.desc&limit=50",{auth:user.access_token});return json({ok:true,audit:rows||[]});}
  if(a==="admin_member_listings"){await requireRole(user,env);const id=clean(q.get("member_id"),80);if(!/^[0-9a-f-]{36}$/i.test(id))throw fail("شناسه عضو معتبر نیست.");const rows=await sb(env,"GET","/rest/v1/listings?select=id,title,product_type,weight,weight_unit,purity,province,city,description,pricing_method,pricing_value,price,image_url,image_url_2,status,created_at,updated_at,deleted_at,invoice_path&owner_user_id=eq."+id+"&deleted_at=is.null&order=created_at.desc&limit=10",{auth:user.access_token});return json({ok:true,member_id:id,listings:(rows||[]).map(x=>({...publicListing(x),invoice_available:!!x.invoice_path}))});}
  if(a==="admin_invoice"){await requireRole(user,env,["admin","listing_manager"]);const id=Number(q.get("listing_id"));const rows=await sb(env,"GET","/rest/v1/listings?id=eq."+id+"&select=id,invoice_path&limit=1",{auth:user.access_token})||[];const path=rows[0]?.invoice_path;if(!path)throw fail("فاکتور خصوصی برای این آگهی ثبت نشده است.");const encoded=path.split("/").map(encodeURIComponent).join("/");const signed=await sb(env,"POST","/storage/v1/object/sign/listing-invoices/"+encoded,{auth:user.access_token,body:{expiresIn:90}});let url=signed?.signedURL||signed?.signedUrl;if(url?.startsWith("/"))url=STAGING_URL+"/storage/v1"+url;return json({ok:true,url,expires_in:90});}
  if(a==="notifications"){await requireComplete(user,env);const rows=await sb(env,"GET","/rest/v1/user_notifications?select=id,title,message,read_at,created_at,request_id&recipient_user_id=eq."+user.id+"&order=created_at.desc&limit=50",{auth:user.access_token});return json({ok:true,notifications:rows||[]});}
  if(a==="admin_storage_usage")return json(await getAdminStorageUsage(user,env));
  return getPublicListings(env).then(json);
}
export async function onRequest({request,env}){
  if(request.method==="OPTIONS")return json({},204);
  if(request.method!=="GET"&&request.method!=="POST")return json({ok:false,error:"Method not allowed"},405);
  if(String(env.SUPABASE_URL||"").replace(/\/$/,"")!==STAGING_URL)return json({ok:false,error:"این API فقط به Supabase Staging متصل می‌شود."},503);
  try{
    const q=new URL(request.url).searchParams;
    if(request.method==="GET"){
      const action=q.get("action");
      if(!action||action==="site_slogans"||action==="banners")return getAction(request,env,null,q);
      const user=await authUser(request,env);
      return await getAction(request,env,user,q);
    }
    const {fields,files}=await readBody(request);
    if(fields.action==="track_site_visit")return await postAction(request,env,null,fields,files);
    const user=await authUser(request,env);
    return await postAction(request,env,user,fields,files);
  }catch(e){
    const status=e.status||500;
    return json({ok:false,error:e.message||"عملیات سرور ناموفق بود."},status);
  }
}
