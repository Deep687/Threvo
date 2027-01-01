'use client'

import { Provider } from 'react-redux'
import { makeStore, type RootState } from '@/lib/store'
import { useState, type ReactNode } from 'react'

// Each server render owns its store. Deferred components hydrate from the
// same snapshot even if the browser has already updated the account.
export default function StoreProvider({ children, user }: { children: ReactNode; user: RootState['user']['data'] }) {
    const [store] = useState(() => makeStore(user))
    const [initialState] = useState(() => store.getState())
    return <Provider store={store} serverState={initialState}>{children}</Provider>
}
