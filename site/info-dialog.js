// Native dialog matches the existing detail help; IDs are owned by each instance.
let serial=0;
export function mountInfoDialog(button, title, text) {
 const dialog=document.createElement('dialog'), heading=document.createElement('h2'), form=document.createElement('form'), close=document.createElement('button');
 dialog.id=`info-dialog-${++serial}`; heading.id=dialog.id+'-title';heading.textContent=title;heading.tabIndex=-1;heading.autofocus=true;
 dialog.setAttribute('aria-labelledby',heading.id);form.method='dialog';close.type='submit';close.className='dialog-close';close.textContent='×';close.setAttribute('aria-label','閉じる');
 const paragraph=document.createElement('p');paragraph.textContent=text;form.append(close,heading,paragraph);dialog.append(form);document.body.append(dialog);
 button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-controls',dialog.id);button.setAttribute('aria-label',title);
 const open=()=>{if(!document.querySelector('dialog[open]'))dialog.showModal();};
 button.addEventListener('click',open);dialog.addEventListener('close',()=>button.focus({preventScroll:true}));
 return ()=>{button.removeEventListener('click',open);dialog.close();dialog.remove();};
}
