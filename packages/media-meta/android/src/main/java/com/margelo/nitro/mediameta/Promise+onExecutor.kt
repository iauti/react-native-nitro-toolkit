package com.margelo.nitro.mediameta

import com.margelo.nitro.core.Promise
import java.util.concurrent.Executor

/** Like `Promise.parallel`, but on [executor] instead of a new thread per call. */
internal fun <T> Promise.Companion.onExecutor(executor: Executor, run: () -> T): Promise<T> {
  val promise = Promise<T>()
  executor.execute {
    try {
      promise.resolve(run())
    } catch (error: Throwable) {
      promise.reject(error)
    }
  }
  return promise
}
