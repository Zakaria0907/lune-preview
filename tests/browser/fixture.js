// Serve each fixture in a fresh context. Never change an existing diary.
function freshDiary(){
  if(localStorage.getItem('loom.check-ins')===null) return true;
  document.querySelector('output').textContent='Use a fresh browser context for each fixture.';
  return false;
}

// Wait for the calendar to confirm the write, not a competing lock in the parent frame.
async function confirmWrite(button){
  const doc=button.ownerDocument;
  const sheet=button.closest('dialog');
  button.click();
  while(sheet ? sheet.open : !button.hidden){
    const warning=doc.querySelector(sheet?'#entry [data-warning]':'.demo[data-warning]');
    if(warning) throw Error(warning.textContent);
    await new Promise(requestAnimationFrame);
  }
}
