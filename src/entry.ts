import { Runtime } from 'foldkit'

import { Message, Model, init, update, view } from './main'
import { viewTransition } from './view-transition'

const application = Runtime.makeApplication({
  Model,
  init,
  update,
  view,
  viewTransition,
  container: document.getElementById('root'),
  routing: {
    onUrlRequest: request => Message.ClickedLink({ request }),
    onUrlChange: url => Message.ChangedUrl({ url }),
  },
  devTools: {
    Message,
  },
})

Runtime.run(application)
