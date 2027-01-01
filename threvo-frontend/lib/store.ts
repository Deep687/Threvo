import { configureStore } from '@reduxjs/toolkit'
import userReducer, { type User } from './features/userSlice'

export const makeStore = (data: User | null) => configureStore({
    preloadedState: { user: { data } },
    reducer: {
        user: userReducer,
    },
})

type AppStore = ReturnType<typeof makeStore>
export type RootState = ReturnType<AppStore['getState']>
export type AppDispatch = AppStore['dispatch']
