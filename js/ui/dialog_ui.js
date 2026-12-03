/** Queued, styled dialogs. Confirmations resolve only after an explicit choice. */
const DialogUi = {
  queue: [],
  active: false,
  show(options) {
    return new Promise(resolve => {
      this.queue.push({ options, resolve });
      this.next();
    });
  },
  alert(message, options = {}) { return this.show({ ...options, message }); },
  confirm(message, options = {}) { return this.show({ ...options, message, confirm: true }); },
  next() {
    if (this.active || !this.queue.length) return;
    this.active = true;
    const { options, resolve } = this.queue.shift();
    const previousFocus = document.activeElement;
    const dialog = document.createElement('dialog');
    dialog.className = 'game-dialog' + (options.danger ? ' danger' : '');
    dialog.setAttribute('aria-labelledby', 'game-dialog-title');
    dialog.setAttribute('aria-describedby', 'game-dialog-message');
    const heading = document.createElement('h3');
    heading.id = 'game-dialog-title';
    heading.textContent = options.title || (options.confirm ? '确认操作' : '提示');
    const message = document.createElement('p');
    message.id = 'game-dialog-message';
    message.textContent = options.message;
    const actions = document.createElement('div');
    actions.className = 'game-dialog-actions';
    const finish = value => {
      dialog.close();
      dialog.remove();
      this.active = false;
      if (previousFocus?.isConnected) previousFocus.focus();
      resolve(value);
      this.next();
    };
    if (options.confirm) {
      const cancel = document.createElement('button');
      cancel.type = 'button';
      cancel.textContent = '取消';
      cancel.autofocus = true;
      cancel.addEventListener('click', () => finish(false));
      actions.appendChild(cancel);
    }
    const accept = document.createElement('button');
    accept.type = 'button';
    accept.className = 'primary';
    accept.textContent = options.accept || (options.confirm ? '确认' : '知道了');
    accept.autofocus = !options.confirm;
    accept.addEventListener('click', () => finish(true));
    actions.appendChild(accept);
    dialog.append(heading, message, actions);
    dialog.addEventListener('cancel', event => { event.preventDefault(); finish(false); });
    dialog.addEventListener('click', event => {
      const rect = dialog.getBoundingClientRect();
      if (event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom)) finish(false);
    });
    document.body.appendChild(dialog);
    dialog.showModal();
  }
};
