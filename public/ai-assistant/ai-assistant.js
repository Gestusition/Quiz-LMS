// \0rolldown/runtime.js
var o = Object.create, h = Object.defineProperty, wn = Object.getOwnPropertyDescriptor, hr = Object.getOwnPropertyNames, i = Object.getPrototypeOf, a = Object.prototype.hasOwnProperty, e = (e, t) => () => (t || (e((t = { exports: {} }).exports, t, t.exports), e = null), t.exports), s = (e, t, n, r) => {
	if (t && typeof t == "object" || typeof t == "function") for (let i of hr(t)) !a.call(e, i) && i !== n && (r = wn(t, i), h(e, i, {
		get: r && r.get && !r.configurable ? r.get : () => t[i],
		enumerable: !r || r.enumerable
	}));
	return e;
}, 
// node_modules/scheduler/cjs/scheduler.production.js
c = /* @__PURE__ */ e(((e) => {
	function t(e, t) {
		var n = e.length;
		for (e.push(t); 0 < n;) {
			var r = n - 1 >>> 1, a = e[r];
			if (0 < i(a, t)) e[r] = t, e[n] = a, n = r;
			else break;
		}
	}
	function n(e) {
		return e.length === 0 ? null : e[0];
	}
	function r(e) {
		if (e.length === 0) return null;
		var t = e[0], n = e.pop();
		if (n !== t) {
			e[0] = n;
			for (var r = 0, a = e.length, o = a >>> 1; r < o;) {
				var s = 2 * (r + 1) - 1, c = e[s], l = s + 1, u = e[l];
				if (0 > i(c, n)) l < a && 0 > i(u, c) ? (e[r] = u, e[l] = n, r = l) : (e[r] = c, e[s] = n, r = s);
				else if (l < a && 0 > i(u, n)) e[r] = u, e[l] = n, r = l;
				else break;
			}
		}
		return t;
	}
	function i(e, t) {
		var n = e.sortIndex - t.sortIndex;
		return n === 0 ? e.id - t.id : n;
	}
	if (e.unstable_now = void 0, typeof performance == "object" && typeof performance.now == "function") {
		var a = performance;
		e.unstable_now = function() {
			return a.now();
		};
	} else {
		var o = Date, s = o.now();
		e.unstable_now = function() {
			return o.now() - s;
		};
	}
	var c = [], l = [], u = 1, d = null, f = 3, p = !1, m = !1, h = !1, g = !1, _ = typeof setTimeout == "function" ? setTimeout : null, v = typeof clearTimeout == "function" ? clearTimeout : null, y = typeof setImmediate < "u" ? setImmediate : null;
	function b(e) {
		for (var i = n(l); i !== null;) {
			if (i.callback === null) r(l);
			else if (i.startTime <= e) r(l), i.sortIndex = i.expirationTime, t(c, i);
			else break;
			i = n(l);
		}
	}
	function x(e) {
		if (h = !1, b(e), !m) {
			if (n(c) !== null) m = !0, S || (S = !0, E());
			else {
				var t = n(l);
				t !== null && re(x, t.startTime - e);
			}
		}
	}
	var S = !1, C = -1, ee = 5, te = -1;
	function w() {
		return g ? !0 : !(e.unstable_now() - te < ee);
	}
	function T() {
		if (g = !1, S) {
			var t = e.unstable_now();
			te = t;
			var i = !0;
			try {
				e: {
					m = !1, h && (h = !1, v(C), C = -1), p = !0;
					var a = f;
					try {
						t: {
							for (b(t), d = n(c); d !== null && !(d.expirationTime > t && w());) {
								var o = d.callback;
								if (typeof o == "function") {
									d.callback = null, f = d.priorityLevel;
									var s = o(d.expirationTime <= t);
									if (t = e.unstable_now(), typeof s == "function") {
										d.callback = s, b(t), i = !0;
										break t;
									}
									d === n(c) && r(c), b(t);
								} else r(c);
								d = n(c);
							}
							if (d !== null) i = !0;
							else {
								var u = n(l);
								u !== null && re(x, u.startTime - t), i = !1;
							}
						}
						break e;
					} finally {
						d = null, f = a, p = !1;
					}
					i = void 0;
				}
			} finally {
				i ? E() : S = !1;
			}
		}
	}
	var E;
	if (typeof y == "function") E = function() {
		y(T);
	};
	else if (typeof MessageChannel < "u") {
		var D = new MessageChannel(), ne = D.port2;
		D.port1.onmessage = T, E = function() {
			ne.postMessage(null);
		};
	} else E = function() {
		_(T, 0);
	};
	function re(t, n) {
		C = _(function() {
			t(e.unstable_now());
		}, n);
	}
	e.unstable_IdlePriority = 5, e.unstable_ImmediatePriority = 1, e.unstable_LowPriority = 4, e.unstable_NormalPriority = 3, e.unstable_Profiling = null, e.unstable_UserBlockingPriority = 2, e.unstable_cancelCallback = function(e) {
		e.callback = null;
	}, e.unstable_forceFrameRate = function(e) {
		0 > e || 125 < e ? console.error("forceFrameRate takes a positive int between 0 and 125, forcing frame rates higher than 125 fps is not supported") : ee = 0 < e ? Math.floor(1e3 / e) : 5;
	}, e.unstable_getCurrentPriorityLevel = function() {
		return f;
	}, e.unstable_next = function(e) {
		switch (f) {
			case 1:
			case 2:
			case 3:
				var t = 3;
				break;
			default: t = f;
		}
		var n = f;
		f = t;
		try {
			return e();
		} finally {
			f = n;
		}
	}, e.unstable_requestPaint = function() {
		g = !0;
	}, e.unstable_runWithPriority = function(e, t) {
		switch (e) {
			case 1:
			case 2:
			case 3:
			case 4:
			case 5: break;
			default: e = 3;
		}
		var n = f;
		f = e;
		try {
			return t();
		} finally {
			f = n;
		}
	}, e.unstable_scheduleCallback = function(r, i, a) {
		var o = e.unstable_now();
		switch (typeof a == "object" && a ? (a = a.delay, a = typeof a == "number" && 0 < a ? o + a : o) : a = o, r) {
			case 1:
				var s = -1;
				break;
			case 2:
				s = 250;
				break;
			case 5:
				s = 0x3fffffff;
				break;
			case 4:
				s = 1e4;
				break;
			default: s = 5e3;
		}
		return s = a + s, r = {
			id: u++,
			callback: i,
			priorityLevel: r,
			startTime: a,
			expirationTime: s,
			sortIndex: -1
		}, a > o ? (r.sortIndex = a, t(l, r), n(c) === null && r === n(l) && (h ? (v(C), C = -1) : h = !0, re(x, a - o))) : (r.sortIndex = s, t(c, r), m || p || (m = !0, S || (S = !0, E()))), r;
	}, e.unstable_shouldYield = w, e.unstable_wrapCallback = function(e) {
		var t = f;
		return function() {
			var n = f;
			f = t;
			try {
				return e.apply(this, arguments);
			} finally {
				f = n;
			}
		};
	};
})), 
// node_modules/scheduler/index.js
l = /* @__PURE__ */ e(((e, t) => {
	t.exports = c();
})), 
// node_modules/react/cjs/react.production.js
u = /* @__PURE__ */ e(((e) => {
	var t = Symbol.for("react.transitional.element"), n = Symbol.for("react.portal"), r = Symbol.for("react.fragment"), i = Symbol.for("react.strict_mode"), a = Symbol.for("react.profiler"), o = Symbol.for("react.consumer"), s = Symbol.for("react.context"), c = Symbol.for("react.forward_ref"), l = Symbol.for("react.suspense"), u = Symbol.for("react.memo"), d = Symbol.for("react.lazy"), f = Symbol.for("react.activity"), p = Symbol.iterator, m = {
		isMounted: function() {
			return !1;
		},
		enqueueForceUpdate: function() {},
		enqueueReplaceState: function() {},
		enqueueSetState: function() {}
	}, h = Object.assign, g = {};
	function _(e, t, n) {
		this.props = e, this.context = t, this.refs = g, this.updater = n || m;
	}
	function v() {}
	_.prototype.isReactComponent = {}, _.prototype.setState = function(e, t) {
		if (typeof e != "object" && typeof e != "function" && e != null) throw Error("takes an object of state variables to update or a function which returns an object of state variables.");
		this.updater.enqueueSetState(this, e, t, "setState");
	}, _.prototype.forceUpdate = function(e) {
		this.updater.enqueueForceUpdate(this, e, "forceUpdate");
	}, v.prototype = _.prototype;
	function y(e, t, n) {
		this.props = e, this.context = t, this.refs = g, this.updater = n || m;
	}
	var b = y.prototype = new v();
	b.constructor = y, h(b, _.prototype), b.isPureReactComponent = !0;
	var x = Array.isArray;
	function S() {}
	var C = {
		H: null,
		A: null,
		T: null,
		S: null
	}, ee = Object.prototype.hasOwnProperty;
	function te(e, n, r) {
		var i = r.ref;
		return {
			$$typeof: t,
			type: e,
			key: n,
			ref: i === void 0 ? null : i,
			props: r
		};
	}
	function w(e) {
		return typeof e == "object" && !!e && e.$$typeof === t;
	}
	var T = /\/+/g;
	function E(e, t) {
		return typeof e == "object" && e && e.key != null ? function(e) {
			var t = {
				"=": "=0",
				":": "=2"
			};
			return "$" + e.replace(/[=:]/g, function(e) {
				return t[e];
			});
		}("" + e.key) : t.toString(36);
	}
	function D(e, r, i, a, o) {
		var s = typeof e;
		(s === "undefined" || s === "boolean") && (e = null);
		var c = !1;
		if (e === null) c = !0;
		else switch (s) {
			case "bigint":
			case "string":
			case "number":
				c = !0;
				break;
			case "object": switch (e.$$typeof) {
				case t:
				case n:
					c = !0;
					break;
				case d: return c = e._init, D(c(e._payload), r, i, a, o);
			}
		}
		if (c) return o = o(e), c = a === "" ? "." + E(e, 0) : a, x(o) ? (i = "", c != null && (i = c.replace(T, "$&/") + "/"), D(o, r, i, "", function(e) {
			return e;
		})) : o != null && (w(o) && (o = function(e, t) {
			return te(e.type, t, e.props);
		}(o, i + (o.key == null || e && e.key === o.key ? "" : ("" + o.key).replace(T, "$&/") + "/") + c)), r.push(o)), 1;
		c = 0;
		var l = a === "" ? "." : a + ":";
		if (x(e)) for (var u = 0; u < e.length; u++) a = e[u], s = l + E(a, u), c += D(a, r, i, s, o);
		else if (typeof (u = function(e) {
			return typeof e != "object" || !e ? null : typeof (e = p && e[p] || e["@@iterator"]) == "function" ? e : null;
		}(e)) == "function") for (e = u.call(e), u = 0; !(a = e.next()).done;) a = a.value, s = l + E(a, u++), c += D(a, r, i, s, o);
		else if (s === "object") {
			if (typeof e.then == "function") return D(function(e) {
				switch (e.status) {
					case "fulfilled": return e.value;
					case "rejected": throw e.reason;
					default: switch (typeof e.status == "string" ? e.then(S, S) : (e.status = "pending", e.then(function(t) {
						e.status === "pending" && (e.status = "fulfilled", e.value = t);
					}, function(t) {
						e.status === "pending" && (e.status = "rejected", e.reason = t);
					})), e.status) {
						case "fulfilled": return e.value;
						case "rejected": throw e.reason;
					}
				}
				throw e;
			}(e), r, i, a, o);
			throw r = String(e), Error("Objects are not valid as a React child (found: " + (r === "[object Object]" ? "object with keys {" + Object.keys(e).join(", ") + "}" : r) + "). If you meant to render a collection of children, use an array instead.");
		}
		return c;
	}
	function ne(e, t, n) {
		if (e == null) return e;
		var r = [], i = 0;
		return D(e, r, "", "", function(e) {
			return t.call(n, e, i++);
		}), r;
	}
	function re(e) {
		if (e._status === -1) {
			var t = e._result;
			(t = t()).then(function(t) {
				(e._status === 0 || e._status === -1) && (e._status = 1, e._result = t);
			}, function(t) {
				(e._status === 0 || e._status === -1) && (e._status = 2, e._result = t);
			}), e._status === -1 && (e._status = 0, e._result = t);
		}
		if (e._status === 1) return e._result.default;
		throw e._result;
	}
	var O = typeof reportError == "function" ? reportError : function(e) {
		if (typeof window == "object" && typeof window.ErrorEvent == "function") {
			var t = new window.ErrorEvent("error", {
				bubbles: !0,
				cancelable: !0,
				message: typeof e == "object" && e && typeof e.message == "string" ? String(e.message) : String(e),
				error: e
			});
			if (!window.dispatchEvent(t)) return;
		} else if (typeof process == "object" && typeof process.emit == "function") {
			process.emit("uncaughtException", e);
			return;
		}
		console.error(e);
	}, ie = {
		map: ne,
		forEach: function(e, t, n) {
			ne(e, function() {
				t.apply(this, arguments);
			}, n);
		},
		count: function(e) {
			var t = 0;
			return ne(e, function() {
				t++;
			}), t;
		},
		toArray: function(e) {
			return ne(e, function(e) {
				return e;
			}) || [];
		},
		only: function(e) {
			if (!w(e)) throw Error("React.Children.only expected to receive a single React element child.");
			return e;
		}
	};
	e.Activity = f, e.Children = ie, e.Component = _, e.Fragment = r, e.Profiler = a, e.PureComponent = y, e.StrictMode = i, e.Suspense = l, e.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE = C, e.__COMPILER_RUNTIME = {
		__proto__: null,
		c: function(e) {
			return C.H.useMemoCache(e);
		}
	}, e.cache = function(e) {
		return function() {
			return e.apply(null, arguments);
		};
	}, e.cacheSignal = function() {
		return null;
	}, e.cloneElement = function(e, t, n) {
		if (e == null) throw Error("The argument must be a React element, but you passed " + e + ".");
		var r = h({}, e.props), i = e.key;
		if (t != null) for (a in t.key !== void 0 && (i = "" + t.key), t) !ee.call(t, a) || a === "key" || a === "__self" || a === "__source" || a === "ref" && t.ref === void 0 || (r[a] = t[a]);
		var a = arguments.length - 2;
		if (a === 1) r.children = n;
		else if (1 < a) {
			for (var o = Array(a), s = 0; s < a; s++) o[s] = arguments[s + 2];
			r.children = o;
		}
		return te(e.type, i, r);
	}, e.createContext = function(e) {
		return e = {
			$$typeof: s,
			_currentValue: e,
			_currentValue2: e,
			_threadCount: 0,
			Provider: null,
			Consumer: null
		}, e.Provider = e, e.Consumer = {
			$$typeof: o,
			_context: e
		}, e;
	}, e.createElement = function(e, t, n) {
		var r, i = {}, a = null;
		if (t != null) for (r in t.key !== void 0 && (a = "" + t.key), t) ee.call(t, r) && r !== "key" && r !== "__self" && r !== "__source" && (i[r] = t[r]);
		var o = arguments.length - 2;
		if (o === 1) i.children = n;
		else if (1 < o) {
			for (var s = Array(o), c = 0; c < o; c++) s[c] = arguments[c + 2];
			i.children = s;
		}
		if (e && e.defaultProps) for (r in o = e.defaultProps) i[r] === void 0 && (i[r] = o[r]);
		return te(e, a, i);
	}, e.createRef = function() {
		return { current: null };
	}, e.forwardRef = function(e) {
		return {
			$$typeof: c,
			render: e
		};
	}, e.isValidElement = w, e.lazy = function(e) {
		return {
			$$typeof: d,
			_payload: {
				_status: -1,
				_result: e
			},
			_init: re
		};
	}, e.memo = function(e, t) {
		return {
			$$typeof: u,
			type: e,
			compare: t === void 0 ? null : t
		};
	}, e.startTransition = function(e) {
		var t = C.T, n = {};
		C.T = n;
		try {
			var r = e(), i = C.S;
			i !== null && i(n, r), typeof r == "object" && r && typeof r.then == "function" && r.then(S, O);
		} catch (e) {
			O(e);
		} finally {
			t !== null && n.types !== null && (t.types = n.types), C.T = t;
		}
	}, e.unstable_useCacheRefresh = function() {
		return C.H.useCacheRefresh();
	}, e.use = function(e) {
		return C.H.use(e);
	}, e.useActionState = function(e, t, n) {
		return C.H.useActionState(e, t, n);
	}, e.useCallback = function(e, t) {
		return C.H.useCallback(e, t);
	}, e.useContext = function(e) {
		return C.H.useContext(e);
	}, e.useDebugValue = function() {}, e.useDeferredValue = function(e, t) {
		return C.H.useDeferredValue(e, t);
	}, e.useEffect = function(e, t) {
		return C.H.useEffect(e, t);
	}, e.useEffectEvent = function(e) {
		return C.H.useEffectEvent(e);
	}, e.useId = function() {
		return C.H.useId();
	}, e.useImperativeHandle = function(e, t, n) {
		return C.H.useImperativeHandle(e, t, n);
	}, e.useInsertionEffect = function(e, t) {
		return C.H.useInsertionEffect(e, t);
	}, e.useLayoutEffect = function(e, t) {
		return C.H.useLayoutEffect(e, t);
	}, e.useMemo = function(e, t) {
		return C.H.useMemo(e, t);
	}, e.useOptimistic = function(e, t) {
		return C.H.useOptimistic(e, t);
	}, e.useReducer = function(e, t, n) {
		return C.H.useReducer(e, t, n);
	}, e.useRef = function(e) {
		return C.H.useRef(e);
	}, e.useState = function(e) {
		return C.H.useState(e);
	}, e.useSyncExternalStore = function(e, t, n) {
		return C.H.useSyncExternalStore(e, t, n);
	}, e.useTransition = function() {
		return C.H.useTransition();
	}, e.version = "19.2.7";
})), 
// node_modules/react/index.js
d = /* @__PURE__ */ e(((e, t) => {
	t.exports = u();
})), 
// node_modules/react-dom/cjs/react-dom.production.js
f = /* @__PURE__ */ e(((e) => {
	var t = d();
	function n(e) {
		var t = "https://react.dev/errors/" + e;
		if (1 < arguments.length) {
			t += "?args[]=" + encodeURIComponent(arguments[1]);
			for (var n = 2; n < arguments.length; n++) t += "&args[]=" + encodeURIComponent(arguments[n]);
		}
		return "Minified React error #" + e + "; visit " + t + " for the full message or use the non-minified dev environment for full errors and additional helpful warnings.";
	}
	function r() {}
	var i = {
		d: {
			f: r,
			r: function() {
				throw Error(n(522));
			},
			D: r,
			C: r,
			L: r,
			m: r,
			X: r,
			S: r,
			M: r
		},
		p: 0,
		findDOMNode: null
	}, a = Symbol.for("react.portal"), o = t.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
	function s(e, t) {
		if (e === "font") return "";
		if (typeof t == "string") return t === "use-credentials" ? t : "";
	}
	e.__DOM_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE = i, e.createPortal = function(e, t) {
		var r = 2 < arguments.length && arguments[2] !== void 0 ? arguments[2] : null;
		if (!t || t.nodeType !== 1 && t.nodeType !== 9 && t.nodeType !== 11) throw Error(n(299));
		return function(e, t, n) {
			var r = 3 < arguments.length && arguments[3] !== void 0 ? arguments[3] : null;
			return {
				$$typeof: a,
				key: r == null ? null : "" + r,
				children: e,
				containerInfo: t,
				implementation: n
			};
		}(e, t, null, r);
	}, e.flushSync = function(e) {
		var t = o.T, n = i.p;
		try {
			if (o.T = null, i.p = 2, e) return e();
		} finally {
			o.T = t, i.p = n, i.d.f();
		}
	}, e.preconnect = function(e, t) {
		typeof e == "string" && (t ? (t = t.crossOrigin, t = typeof t == "string" ? t === "use-credentials" ? t : "" : void 0) : t = null, i.d.C(e, t));
	}, e.prefetchDNS = function(e) {
		typeof e == "string" && i.d.D(e);
	}, e.preinit = function(e, t) {
		if (typeof e == "string" && t && typeof t.as == "string") {
			var n = t.as, r = s(n, t.crossOrigin), a = typeof t.integrity == "string" ? t.integrity : void 0, o = typeof t.fetchPriority == "string" ? t.fetchPriority : void 0;
			n === "style" ? i.d.S(e, typeof t.precedence == "string" ? t.precedence : void 0, {
				crossOrigin: r,
				integrity: a,
				fetchPriority: o
			}) : n === "script" && i.d.X(e, {
				crossOrigin: r,
				integrity: a,
				fetchPriority: o,
				nonce: typeof t.nonce == "string" ? t.nonce : void 0
			});
		}
	}, e.preinitModule = function(e, t) {
		if (typeof e == "string") {
			if (typeof t == "object" && t) {
				if (t.as == null || t.as === "script") {
					var n = s(t.as, t.crossOrigin);
					i.d.M(e, {
						crossOrigin: n,
						integrity: typeof t.integrity == "string" ? t.integrity : void 0,
						nonce: typeof t.nonce == "string" ? t.nonce : void 0
					});
				}
			} else t ?? i.d.M(e);
		}
	}, e.preload = function(e, t) {
		if (typeof e == "string" && typeof t == "object" && t && typeof t.as == "string") {
			var n = t.as, r = s(n, t.crossOrigin);
			i.d.L(e, n, {
				crossOrigin: r,
				integrity: typeof t.integrity == "string" ? t.integrity : void 0,
				nonce: typeof t.nonce == "string" ? t.nonce : void 0,
				type: typeof t.type == "string" ? t.type : void 0,
				fetchPriority: typeof t.fetchPriority == "string" ? t.fetchPriority : void 0,
				referrerPolicy: typeof t.referrerPolicy == "string" ? t.referrerPolicy : void 0,
				imageSrcSet: typeof t.imageSrcSet == "string" ? t.imageSrcSet : void 0,
				imageSizes: typeof t.imageSizes == "string" ? t.imageSizes : void 0,
				media: typeof t.media == "string" ? t.media : void 0
			});
		}
	}, e.preloadModule = function(e, t) {
		if (typeof e == "string") {
			if (t) {
				var n = s(t.as, t.crossOrigin);
				i.d.m(e, {
					as: typeof t.as == "string" && t.as !== "script" ? t.as : void 0,
					crossOrigin: n,
					integrity: typeof t.integrity == "string" ? t.integrity : void 0
				});
			} else i.d.m(e);
		}
	}, e.requestFormReset = function(e) {
		i.d.r(e);
	}, e.unstable_batchedUpdates = function(e, t) {
		return e(t);
	}, e.useFormState = function(e, t, n) {
		return o.H.useFormState(e, t, n);
	}, e.useFormStatus = function() {
		return o.H.useHostTransitionStatus();
	}, e.version = "19.2.7";
})), 
// node_modules/react-dom/index.js
p = /* @__PURE__ */ e(((e, t) => {
	function n() {
		if (typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ < "u" && typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE == "function") try {
			__REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(n);
		} catch (e) {
			console.error(e);
		}
	}
	n(), t.exports = f();
})), 
// node_modules/react-dom/cjs/react-dom-client.production.js
m = /* @__PURE__ */ e(((e) => {
	var t = l(), n = d(), r = p();
	function i(e) {
		var t = "https://react.dev/errors/" + e;
		if (1 < arguments.length) {
			t += "?args[]=" + encodeURIComponent(arguments[1]);
			for (var n = 2; n < arguments.length; n++) t += "&args[]=" + encodeURIComponent(arguments[n]);
		}
		return "Minified React error #" + e + "; visit " + t + " for the full message or use the non-minified dev environment for full errors and additional helpful warnings.";
	}
	function a(e) {
		var t = e, n = e;
		if (e.alternate) for (; t.return;) t = t.return;
		else {
			e = t;
			do
				(t = e).flags & 4098 && (n = t.return), e = t.return;
			while (e);
		}
		return t.tag === 3 ? n : null;
	}
	function o(e) {
		if (e.tag === 13) {
			var t = e.memoizedState;
			if (t === null && (e = e.alternate) !== null && (t = e.memoizedState), t !== null) return t.dehydrated;
		}
		return null;
	}
	function s(e) {
		if (e.tag === 31) {
			var t = e.memoizedState;
			if (t === null && (e = e.alternate) !== null && (t = e.memoizedState), t !== null) return t.dehydrated;
		}
		return null;
	}
	function c(e) {
		if (a(e) !== e) throw Error(i(188));
	}
	function u(e) {
		var t = e.tag;
		if (t === 5 || t === 26 || t === 27 || t === 6) return e;
		for (e = e.child; e !== null;) {
			if ((t = u(e)) !== null) return t;
			e = e.sibling;
		}
		return null;
	}
	var f = Object.assign, m = Symbol.for("react.element"), h = Symbol.for("react.transitional.element"), g = Symbol.for("react.portal"), _ = Symbol.for("react.fragment"), v = Symbol.for("react.strict_mode"), y = Symbol.for("react.profiler"), b = Symbol.for("react.consumer"), x = Symbol.for("react.context"), S = Symbol.for("react.forward_ref"), C = Symbol.for("react.suspense"), ee = Symbol.for("react.suspense_list"), te = Symbol.for("react.memo"), w = Symbol.for("react.lazy"), T = Symbol.for("react.activity"), E = Symbol.for("react.memo_cache_sentinel"), D = Symbol.iterator;
	function ne(e) {
		return typeof e != "object" || !e ? null : typeof (e = D && e[D] || e["@@iterator"]) == "function" ? e : null;
	}
	var re = Symbol.for("react.client.reference");
	function O(e) {
		if (e == null) return null;
		if (typeof e == "function") return e.$$typeof === re ? null : e.displayName || e.name || null;
		if (typeof e == "string") return e;
		switch (e) {
			case _: return "Fragment";
			case y: return "Profiler";
			case v: return "StrictMode";
			case C: return "Suspense";
			case ee: return "SuspenseList";
			case T: return "Activity";
		}
		if (typeof e == "object") switch (e.$$typeof) {
			case g: return "Portal";
			case x: return e.displayName || "Context";
			case b: return (e._context.displayName || "Context") + ".Consumer";
			case S:
				var t = e.render;
				return e = e.displayName, e ||= (e = t.displayName || t.name || "") === "" ? "ForwardRef" : "ForwardRef(" + e + ")";
			case te: return (t = e.displayName || null) === null ? O(e.type) || "Memo" : t;
			case w:
				t = e._payload, e = e._init;
				try {
					return O(e(t));
				} catch {}
		}
		return null;
	}
	var ie = Array.isArray, k = n.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE, A = r.__DOM_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE, ae = {
		pending: !1,
		data: null,
		method: null,
		action: null
	}, oe = [], se = -1;
	function ce(e) {
		return { current: e };
	}
	function j(e) {
		0 > se || (e.current = oe[se], oe[se] = null, se--);
	}
	function M(e, t) {
		se++, oe[se] = e.current, e.current = t;
	}
	var le = ce(null), ue = ce(null), de = ce(null), fe = ce(null);
	function pe(e, t) {
		switch (M(de, t), M(ue, e), M(le, null), t.nodeType) {
			case 9:
			case 11:
				e = (e = t.documentElement) && (e = e.namespaceURI) ? w2(e) : 0;
				break;
			default: if (e = t.tagName, t = t.namespaceURI) t = w2(t), e = T2(t, e);
			else switch (e) {
				case "svg":
					e = 1;
					break;
				case "math":
					e = 2;
					break;
				default: e = 0;
			}
		}
		j(le), M(le, e);
	}
	function me() {
		j(le), j(ue), j(de);
	}
	function he(e) {
		e.memoizedState !== null && M(fe, e);
		var t = le.current, n = T2(t, e.type);
		t !== n && (M(ue, e), M(le, n));
	}
	function ge(e) {
		ue.current === e && (j(le), j(ue)), fe.current === e && (j(fe), S3._currentValue = ae);
	}
	var _e, ve;
	function ye(e) {
		if (_e === void 0) try {
			throw Error();
		} catch (e) {
			var t = e.stack.trim().match(/\n( *(at )?)/);
			_e = t && t[1] || "", ve = -1 < e.stack.indexOf("\n    at") ? " (<anonymous>)" : -1 < e.stack.indexOf("@") ? "@unknown:0:0" : "";
		}
		return "\n" + _e + e + ve;
	}
	var be = !1;
	function xe(e, t) {
		if (!e || be) return "";
		be = !0;
		var n = Error.prepareStackTrace;
		Error.prepareStackTrace = void 0;
		try {
			var r = { DetermineComponentFrameRoot: function() {
				try {
					if (t) {
						var n = function() {
							throw Error();
						};
						if (Object.defineProperty(n.prototype, "props", { set: function() {
							throw Error();
						} }), typeof Reflect == "object" && Reflect.construct) {
							try {
								Reflect.construct(n, []);
							} catch (e) {
								var r = e;
							}
							Reflect.construct(e, [], n);
						} else {
							try {
								n.call();
							} catch (e) {
								r = e;
							}
							e.call(n.prototype);
						}
					} else {
						try {
							throw Error();
						} catch (e) {
							r = e;
						}
						(n = e()) && typeof n.catch == "function" && n.catch(function() {});
					}
				} catch (e) {
					if (e && r && typeof e.stack == "string") return [e.stack, r.stack];
				}
				return [null, null];
			} };
			r.DetermineComponentFrameRoot.displayName = "DetermineComponentFrameRoot";
			var i = Object.getOwnPropertyDescriptor(r.DetermineComponentFrameRoot, "name");
			i && i.configurable && Object.defineProperty(r.DetermineComponentFrameRoot, "name", { value: "DetermineComponentFrameRoot" });
			var a = r.DetermineComponentFrameRoot(), o = a[0], s = a[1];
			if (o && s) {
				var c = o.split("\n"), l = s.split("\n");
				for (i = r = 0; r < c.length && !c[r].includes("DetermineComponentFrameRoot");) r++;
				for (; i < l.length && !l[i].includes("DetermineComponentFrameRoot");) i++;
				if (r === c.length || i === l.length) for (r = c.length - 1, i = l.length - 1; 1 <= r && 0 <= i && c[r] !== l[i];) i--;
				for (; 1 <= r && 0 <= i; r--, i--) if (c[r] !== l[i]) {
					if (r !== 1 || i !== 1) do
						if (r--, i--, 0 > i || c[r] !== l[i]) {
							var u = "\n" + c[r].replace(" at new ", " at ");
							return e.displayName && u.includes("<anonymous>") && (u = u.replace("<anonymous>", e.displayName)), u;
						}
					while (1 <= r && 0 <= i);
					break;
				}
			}
		} finally {
			be = !1, Error.prepareStackTrace = n;
		}
		return (n = e ? e.displayName || e.name : "") ? ye(n) : "";
	}
	function Se(e, t) {
		switch (e.tag) {
			case 26:
			case 27:
			case 5: return ye(e.type);
			case 16: return ye("Lazy");
			case 13: return e.child !== t && t !== null ? ye("Suspense Fallback") : ye("Suspense");
			case 19: return ye("SuspenseList");
			case 0:
			case 15: return xe(e.type, !1);
			case 11: return xe(e.type.render, !1);
			case 1: return xe(e.type, !0);
			case 31: return ye("Activity");
			default: return "";
		}
	}
	function Ce(e) {
		try {
			var t = "", n = null;
			do
				t += Se(e, n), n = e, e = e.return;
			while (e);
			return t;
		} catch (e) {
			return "\nError generating stack: " + e.message + "\n" + e.stack;
		}
	}
	var we = Object.prototype.hasOwnProperty, Te = t.unstable_scheduleCallback, Ee = t.unstable_cancelCallback, et = t.unstable_shouldYield, tt = t.unstable_requestPaint, nt = t.unstable_now, rt = t.unstable_getCurrentPriorityLevel, it = t.unstable_ImmediatePriority, at = t.unstable_UserBlockingPriority, ot = t.unstable_NormalPriority, st = t.unstable_LowPriority, ct = t.unstable_IdlePriority, lt = t.log, ut = t.unstable_setDisableYieldValue, dt = null, ft = null;
	function pt(e) {
		if (typeof lt == "function" && ut(e), ft && typeof ft.setStrictMode == "function") try {
			ft.setStrictMode(dt, e);
		} catch {}
	}
	var mt = Math.clz32 ? Math.clz32 : function(e) {
		return (e >>>= 0) == 0 ? 32 : 31 - (ht(e) / gt | 0) | 0;
	}, ht = Math.log, gt = Math.LN2, _t = 256, vt = 262144, yt = 4194304;
	function bt(e) {
		var t = e & 42;
		if (t !== 0) return t;
		switch (e & -e) {
			case 1: return 1;
			case 2: return 2;
			case 4: return 4;
			case 8: return 8;
			case 16: return 16;
			case 32: return 32;
			case 64: return 64;
			case 128: return 128;
			case 256:
			case 512:
			case 1024:
			case 2048:
			case 4096:
			case 8192:
			case 16384:
			case 32768:
			case 65536:
			case 131072: return e & 261888;
			case 262144:
			case 524288:
			case 1048576:
			case 2097152: return e & 3932160;
			case 4194304:
			case 8388608:
			case 16777216:
			case 33554432: return e & 62914560;
			case 67108864: return 67108864;
			case 0x8000000: return 0x8000000;
			case 268435456: return 268435456;
			case 536870912: return 536870912;
			case 0x40000000: return 0;
			default: return e;
		}
	}
	function xt(e, t, n) {
		var r = e.pendingLanes;
		if (r === 0) return 0;
		var i = 0, a = e.suspendedLanes, o = e.pingedLanes;
		e = e.warmLanes;
		var s = r & 0x7ffffff;
		return s === 0 ? (s = r & ~a) === 0 ? o === 0 ? n || (n = r & ~e) !== 0 && (i = bt(n)) : i = bt(o) : i = bt(s) : (r = s & ~a) === 0 ? (o &= s) === 0 ? n || (n = s & ~e) !== 0 && (i = bt(n)) : i = bt(o) : i = bt(r), i === 0 ? 0 : t !== 0 && t !== i && (t & a) === 0 && (a = i & -i, n = t & -t, a >= n || a === 32 && n & 4194048) ? t : i;
	}
	function St(e, t) {
		return (e.pendingLanes & ~(e.suspendedLanes & ~e.pingedLanes) & t) === 0;
	}
	function Ct(e, t) {
		switch (e) {
			case 1:
			case 2:
			case 4:
			case 8:
			case 64: return t + 250;
			case 16:
			case 32:
			case 128:
			case 256:
			case 512:
			case 1024:
			case 2048:
			case 4096:
			case 8192:
			case 16384:
			case 32768:
			case 65536:
			case 131072:
			case 262144:
			case 524288:
			case 1048576:
			case 2097152: return t + 5e3;
			default: return -1;
		}
	}
	function wt() {
		var e = yt;
		return !((yt <<= 1) & 62914560) && (yt = 4194304), e;
	}
	function Tt(e) {
		for (var t = [], n = 0; 31 > n; n++) t.push(e);
		return t;
	}
	function Et(e, t) {
		e.pendingLanes |= t, t !== 268435456 && (e.suspendedLanes = 0, e.pingedLanes = 0, e.warmLanes = 0);
	}
	function en(e, t, n) {
		e.pendingLanes |= t, e.suspendedLanes &= ~t;
		var r = 31 - mt(t);
		e.entangledLanes |= t, e.entanglements[r] = e.entanglements[r] | 0x40000000 | n & 261930;
	}
	function tn(e, t) {
		var n = e.entangledLanes |= t;
		for (e = e.entanglements; n;) {
			var r = 31 - mt(n), i = 1 << r;
			i & t | e[r] & t && (e[r] |= t), n &= ~i;
		}
	}
	function nn(e, t) {
		var n = t & -t;
		return ((n = n & 42 ? 1 : rn(n)) & (e.suspendedLanes | t)) === 0 ? n : 0;
	}
	function rn(e) {
		switch (e) {
			case 2:
				e = 1;
				break;
			case 8:
				e = 4;
				break;
			case 32:
				e = 16;
				break;
			case 256:
			case 512:
			case 1024:
			case 2048:
			case 4096:
			case 8192:
			case 16384:
			case 32768:
			case 65536:
			case 131072:
			case 262144:
			case 524288:
			case 1048576:
			case 2097152:
			case 4194304:
			case 8388608:
			case 16777216:
			case 33554432:
				e = 128;
				break;
			case 268435456:
				e = 0x8000000;
				break;
			default: e = 0;
		}
		return e;
	}
	function an(e) {
		return e &= -e, 2 < e ? 8 < e ? e & 0x7ffffff ? 32 : 268435456 : 8 : 2;
	}
	function on() {
		var e = A.p;
		return e === 0 ? (e = window.event) === void 0 ? 32 : l6(e.type) : e;
	}
	function sn(e, t) {
		var n = A.p;
		try {
			return A.p = e, t();
		} finally {
			A.p = n;
		}
	}
	var cn = Math.random().toString(36).slice(2), N = "__reactFiber$" + cn, ln = "__reactProps$" + cn, un = "__reactContainer$" + cn, dn = "__reactEvents$" + cn, fn = "__reactListeners$" + cn, pn = "__reactHandles$" + cn, mn = "__reactResources$" + cn, hn = "__reactMarker$" + cn;
	function gn(e) {
		delete e[N], delete e[ln], delete e[dn], delete e[fn], delete e[pn];
	}
	function _n(e) {
		var t = e[N];
		if (t) return t;
		for (var n = e.parentNode; n;) {
			if (t = n[un] || n[N]) {
				if (n = t.alternate, t.child !== null || n !== null && n.child !== null) for (e = y4(e); e !== null;) {
					if (n = e[N]) return n;
					e = y4(e);
				}
				return t;
			}
			e = n, n = e.parentNode;
		}
		return null;
	}
	function vn(e) {
		if (e = e[N] || e[un]) {
			var t = e.tag;
			if (t === 5 || t === 6 || t === 13 || t === 31 || t === 26 || t === 27 || t === 3) return e;
		}
		return null;
	}
	function yn(e) {
		var t = e.tag;
		if (t === 5 || t === 26 || t === 27 || t === 6) return e.stateNode;
		throw Error(i(33));
	}
	function bn(e) {
		var t = e[mn];
		return t ||= e[mn] = {
			hoistableStyles: /* @__PURE__ */ new Map(),
			hoistableScripts: /* @__PURE__ */ new Map()
		};
	}
	function xn(e) {
		e[hn] = !0;
	}
	var P = /* @__PURE__ */ new Set(), Sn = {};
	function Cn(e, t) {
		wn(e, t), wn(e + "Capture", t);
	}
	function wn(e, t) {
		for (Sn[e] = t, e = 0; e < t.length; e++) P.add(t[e]);
	}
	var Tn = RegExp("^[:A-Z_a-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD][:A-Z_a-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD\\-.0-9\\u00B7\\u0300-\\u036F\\u203F-\\u2040]*$"), En = {}, er = {};
	function tr(e, t, n) {
		if (we.call(er, t) || !we.call(En, t) && (Tn.test(t) ? er[t] = !0 : (En[t] = !0, 0))) {
			if (n === null) e.removeAttribute(t);
			else {
				switch (typeof n) {
					case "undefined":
					case "function":
					case "symbol":
						e.removeAttribute(t);
						return;
					case "boolean":
						var r = t.toLowerCase().slice(0, 5);
						if (r !== "data-" && r !== "aria-") {
							e.removeAttribute(t);
							return;
						}
				}
				e.setAttribute(t, "" + n);
			}
		}
	}
	function nr(e, t, n) {
		if (n === null) e.removeAttribute(t);
		else {
			switch (typeof n) {
				case "undefined":
				case "function":
				case "symbol":
				case "boolean":
					e.removeAttribute(t);
					return;
			}
			e.setAttribute(t, "" + n);
		}
	}
	function rr(e, t, n, r) {
		if (r === null) e.removeAttribute(n);
		else {
			switch (typeof r) {
				case "undefined":
				case "function":
				case "symbol":
				case "boolean":
					e.removeAttribute(n);
					return;
			}
			e.setAttributeNS(t, n, "" + r);
		}
	}
	function ir(e) {
		switch (typeof e) {
			case "bigint":
			case "boolean":
			case "number":
			case "string":
			case "undefined":
			case "object": return e;
			default: return "";
		}
	}
	function ar(e) {
		var t = e.type;
		return (e = e.nodeName) && e.toLowerCase() === "input" && (t === "checkbox" || t === "radio");
	}
	function or(e) {
		if (!e._valueTracker) {
			var t = ar(e) ? "checked" : "value";
			e._valueTracker = function(e, t, n) {
				var r = Object.getOwnPropertyDescriptor(e.constructor.prototype, t);
				if (!e.hasOwnProperty(t) && r !== void 0 && typeof r.get == "function" && typeof r.set == "function") {
					var i = r.get, a = r.set;
					return Object.defineProperty(e, t, {
						configurable: !0,
						get: function() {
							return i.call(this);
						},
						set: function(e) {
							n = "" + e, a.call(this, e);
						}
					}), Object.defineProperty(e, t, { enumerable: r.enumerable }), {
						getValue: function() {
							return n;
						},
						setValue: function(e) {
							n = "" + e;
						},
						stopTracking: function() {
							e._valueTracker = null, delete e[t];
						}
					};
				}
			}(e, t, "" + e[t]);
		}
	}
	function sr(e) {
		if (!e) return !1;
		var t = e._valueTracker;
		if (!t) return !0;
		var n = t.getValue(), r = "";
		return e && (r = ar(e) ? e.checked ? "true" : "false" : e.value), (e = r) !== n && (t.setValue(e), !0);
	}
	function cr(e) {
		if ((e ||= typeof document < "u" ? document : void 0) === void 0) return null;
		try {
			return e.activeElement || e.body;
		} catch {
			return e.body;
		}
	}
	var lr = /[\n"\\]/g;
	function ur(e) {
		return e.replace(lr, function(e) {
			return "\\" + e.charCodeAt(0).toString(16) + " ";
		});
	}
	function dr(e, t, n, r, i, a, o, s) {
		e.name = "", o != null && typeof o != "function" && typeof o != "symbol" && typeof o != "boolean" ? e.type = o : e.removeAttribute("type"), t == null ? o !== "submit" && o !== "reset" || e.removeAttribute("value") : o === "number" ? (t === 0 && e.value === "" || e.value != t) && (e.value = "" + ir(t)) : e.value !== "" + ir(t) && (e.value = "" + ir(t)), t == null ? n == null ? r != null && e.removeAttribute("value") : pr(e, o, ir(n)) : pr(e, o, ir(t)), i == null && a != null && (e.defaultChecked = !!a), i != null && (e.checked = i && typeof i != "function" && typeof i != "symbol"), s != null && typeof s != "function" && typeof s != "symbol" && typeof s != "boolean" ? e.name = "" + ir(s) : e.removeAttribute("name");
	}
	function fr(e, t, n, r, i, a, o, s) {
		if (a != null && typeof a != "function" && typeof a != "symbol" && typeof a != "boolean" && (e.type = a), t != null || n != null) {
			if (!(a !== "submit" && a !== "reset" || t != null)) {
				or(e);
				return;
			}
			n = n == null ? "" : "" + ir(n), t = t == null ? n : "" + ir(t), s || t === e.value || (e.value = t), e.defaultValue = t;
		}
		r ??= i, r = typeof r != "function" && typeof r != "symbol" && !!r, e.checked = s ? e.checked : !!r, e.defaultChecked = !!r, o != null && typeof o != "function" && typeof o != "symbol" && typeof o != "boolean" && (e.name = o), or(e);
	}
	function pr(e, t, n) {
		t === "number" && cr(e.ownerDocument) === e || e.defaultValue === "" + n || (e.defaultValue = "" + n);
	}
	function mr(e, t, n, r) {
		if (e = e.options, t) {
			t = {};
			for (var i = 0; i < n.length; i++) t["$" + n[i]] = !0;
			for (n = 0; n < e.length; n++) i = t.hasOwnProperty("$" + e[n].value), e[n].selected !== i && (e[n].selected = i), i && r && (e[n].defaultSelected = !0);
		} else {
			for (n = "" + ir(n), t = null, i = 0; i < e.length; i++) {
				if (e[i].value === n) {
					e[i].selected = !0, r && (e[i].defaultSelected = !0);
					return;
				}
				t !== null || e[i].disabled || (t = e[i]);
			}
			t !== null && (t.selected = !0);
		}
	}
	function hr(e, t, n) {
		t != null && ((t = "" + ir(t)) !== e.value && (e.value = t), n == null) ? e.defaultValue !== t && (e.defaultValue = t) : e.defaultValue = n == null ? "" : "" + ir(n);
	}
	function gr(e, t, n, r) {
		if (t == null) {
			if (r != null) {
				if (n != null) throw Error(i(92));
				if (ie(r)) {
					if (1 < r.length) throw Error(i(93));
					r = r[0];
				}
				n = r;
			}
			t = n ??= "";
		}
		n = ir(t), e.defaultValue = n, (r = e.textContent) === n && r !== "" && r !== null && (e.value = r), or(e);
	}
	function _r(e, t) {
		if (t) {
			var n = e.firstChild;
			if (n && n === e.lastChild && n.nodeType === 3) {
				n.nodeValue = t;
				return;
			}
		}
		e.textContent = t;
	}
	var vr = new Set("animationIterationCount aspectRatio borderImageOutset borderImageSlice borderImageWidth boxFlex boxFlexGroup boxOrdinalGroup columnCount columns flex flexGrow flexPositive flexShrink flexNegative flexOrder gridArea gridRow gridRowEnd gridRowSpan gridRowStart gridColumn gridColumnEnd gridColumnSpan gridColumnStart fontWeight lineClamp lineHeight opacity order orphans scale tabSize widows zIndex zoom fillOpacity floodOpacity stopOpacity strokeDasharray strokeDashoffset strokeMiterlimit strokeOpacity strokeWidth MozAnimationIterationCount MozBoxFlex MozBoxFlexGroup MozLineClamp msAnimationIterationCount msFlex msZoom msFlexGrow msFlexNegative msFlexOrder msFlexPositive msFlexShrink msGridColumn msGridColumnSpan msGridRow msGridRowSpan WebkitAnimationIterationCount WebkitBoxFlex WebKitBoxFlexGroup WebkitBoxOrdinalGroup WebkitColumnCount WebkitColumns WebkitFlex WebkitFlexGrow WebkitFlexPositive WebkitFlexShrink WebkitLineClamp".split(" "));
	function yr(e, t, n) {
		var r = t.indexOf("--") === 0;
		n == null || typeof n == "boolean" || n === "" ? r ? e.setProperty(t, "") : t === "float" ? e.cssFloat = "" : e[t] = "" : r ? e.setProperty(t, n) : typeof n != "number" || n === 0 || vr.has(t) ? t === "float" ? e.cssFloat = n : e[t] = ("" + n).trim() : e[t] = n + "px";
	}
	function F(e, t, n) {
		if (t != null && typeof t != "object") throw Error(i(62));
		if (e = e.style, n != null) {
			for (var r in n) !n.hasOwnProperty(r) || t != null && t.hasOwnProperty(r) || (r.indexOf("--") === 0 ? e.setProperty(r, "") : r === "float" ? e.cssFloat = "" : e[r] = "");
			for (var a in t) r = t[a], t.hasOwnProperty(a) && n[a] !== r && yr(e, a, r);
		} else for (var o in t) t.hasOwnProperty(o) && yr(e, o, t[o]);
	}
	function br(e) {
		if (e.indexOf("-") === -1) return !1;
		switch (e) {
			case "annotation-xml":
			case "color-profile":
			case "font-face":
			case "font-face-src":
			case "font-face-uri":
			case "font-face-format":
			case "font-face-name":
			case "missing-glyph": return !1;
			default: return !0;
		}
	}
	var xr = /* @__PURE__ */ new Map([
		["acceptCharset", "accept-charset"],
		["htmlFor", "for"],
		["httpEquiv", "http-equiv"],
		["crossOrigin", "crossorigin"],
		["accentHeight", "accent-height"],
		["alignmentBaseline", "alignment-baseline"],
		["arabicForm", "arabic-form"],
		["baselineShift", "baseline-shift"],
		["capHeight", "cap-height"],
		["clipPath", "clip-path"],
		["clipRule", "clip-rule"],
		["colorInterpolation", "color-interpolation"],
		["colorInterpolationFilters", "color-interpolation-filters"],
		["colorProfile", "color-profile"],
		["colorRendering", "color-rendering"],
		["dominantBaseline", "dominant-baseline"],
		["enableBackground", "enable-background"],
		["fillOpacity", "fill-opacity"],
		["fillRule", "fill-rule"],
		["floodColor", "flood-color"],
		["floodOpacity", "flood-opacity"],
		["fontFamily", "font-family"],
		["fontSize", "font-size"],
		["fontSizeAdjust", "font-size-adjust"],
		["fontStretch", "font-stretch"],
		["fontStyle", "font-style"],
		["fontVariant", "font-variant"],
		["fontWeight", "font-weight"],
		["glyphName", "glyph-name"],
		["glyphOrientationHorizontal", "glyph-orientation-horizontal"],
		["glyphOrientationVertical", "glyph-orientation-vertical"],
		["horizAdvX", "horiz-adv-x"],
		["horizOriginX", "horiz-origin-x"],
		["imageRendering", "image-rendering"],
		["letterSpacing", "letter-spacing"],
		["lightingColor", "lighting-color"],
		["markerEnd", "marker-end"],
		["markerMid", "marker-mid"],
		["markerStart", "marker-start"],
		["overlinePosition", "overline-position"],
		["overlineThickness", "overline-thickness"],
		["paintOrder", "paint-order"],
		["panose-1", "panose-1"],
		["pointerEvents", "pointer-events"],
		["renderingIntent", "rendering-intent"],
		["shapeRendering", "shape-rendering"],
		["stopColor", "stop-color"],
		["stopOpacity", "stop-opacity"],
		["strikethroughPosition", "strikethrough-position"],
		["strikethroughThickness", "strikethrough-thickness"],
		["strokeDasharray", "stroke-dasharray"],
		["strokeDashoffset", "stroke-dashoffset"],
		["strokeLinecap", "stroke-linecap"],
		["strokeLinejoin", "stroke-linejoin"],
		["strokeMiterlimit", "stroke-miterlimit"],
		["strokeOpacity", "stroke-opacity"],
		["strokeWidth", "stroke-width"],
		["textAnchor", "text-anchor"],
		["textDecoration", "text-decoration"],
		["textRendering", "text-rendering"],
		["transformOrigin", "transform-origin"],
		["underlinePosition", "underline-position"],
		["underlineThickness", "underline-thickness"],
		["unicodeBidi", "unicode-bidi"],
		["unicodeRange", "unicode-range"],
		["unitsPerEm", "units-per-em"],
		["vAlphabetic", "v-alphabetic"],
		["vHanging", "v-hanging"],
		["vIdeographic", "v-ideographic"],
		["vMathematical", "v-mathematical"],
		["vectorEffect", "vector-effect"],
		["vertAdvY", "vert-adv-y"],
		["vertOriginX", "vert-origin-x"],
		["vertOriginY", "vert-origin-y"],
		["wordSpacing", "word-spacing"],
		["writingMode", "writing-mode"],
		["xmlnsXlink", "xmlns:xlink"],
		["xHeight", "x-height"]
	]), Sr = /^[\u0000-\u001F ]*j[\r\n\t]*a[\r\n\t]*v[\r\n\t]*a[\r\n\t]*s[\r\n\t]*c[\r\n\t]*r[\r\n\t]*i[\r\n\t]*p[\r\n\t]*t[\r\n\t]*:/i;
	function Cr(e) {
		return Sr.test("" + e) ? "javascript:throw new Error('React has blocked a javascript: URL as a security precaution.')" : e;
	}
	function I() {}
	var wr = null;
	function Tr(e) {
		return (e = e.target || e.srcElement || window).correspondingUseElement && (e = e.correspondingUseElement), e.nodeType === 3 ? e.parentNode : e;
	}
	var Er = null, ei = null;
	function ti(e) {
		var t = vn(e);
		if (t && (e = t.stateNode)) {
			var n = e[ln] || null;
			switch (e = t.stateNode, t.type) {
				case "input":
					if (dr(e, n.value, n.defaultValue, n.defaultValue, n.checked, n.defaultChecked, n.type, n.name), t = n.name, n.type === "radio" && t != null) {
						for (n = e; n.parentNode;) n = n.parentNode;
						for (n = n.querySelectorAll("input[name=\"" + ur("" + t) + "\"][type=\"radio\"]"), t = 0; t < n.length; t++) {
							var r = n[t];
							if (r !== e && r.form === e.form) {
								var a = r[ln] || null;
								if (!a) throw Error(i(90));
								dr(r, a.value, a.defaultValue, a.defaultValue, a.checked, a.defaultChecked, a.type, a.name);
							}
						}
						for (t = 0; t < n.length; t++) (r = n[t]).form === e.form && sr(r);
					}
					break;
				case "textarea":
					hr(e, n.value, n.defaultValue);
					break;
				case "select": (t = n.value) != null && mr(e, !!n.multiple, t, !1);
			}
		}
	}
	var ni = !1;
	function ri(e, t, n) {
		if (ni) return e(t, n);
		ni = !0;
		try {
			return e(t);
		} finally {
			if (ni = !1, (Er !== null || ei !== null) && (cv(), Er && (t = Er, e = ei, ei = Er = null, ti(t), e))) for (t = 0; t < e.length; t++) ti(e[t]);
		}
	}
	function ii(e, t) {
		var n = e.stateNode;
		if (n === null) return null;
		var r = n[ln] || null;
		if (r === null) return null;
		switch (n = r[t], t) {
			case "onClick":
			case "onClickCapture":
			case "onDoubleClick":
			case "onDoubleClickCapture":
			case "onMouseDown":
			case "onMouseDownCapture":
			case "onMouseMove":
			case "onMouseMoveCapture":
			case "onMouseUp":
			case "onMouseUpCapture":
			case "onMouseEnter":
				(r = !r.disabled) || (e = e.type, r = e !== "button" && e !== "input" && e !== "select" && e !== "textarea"), e = !r;
				break;
			default: e = !1;
		}
		if (e) return null;
		if (n && typeof n != "function") throw Error(i(231, t, typeof n));
		return n;
	}
	var ai = typeof window < "u" && window.document !== void 0 && window.document.createElement !== void 0, oi = !1;
	if (ai) try {
		var si = {};
		Object.defineProperty(si, "passive", { get: function() {
			oi = !0;
		} }), window.addEventListener("test", si, si), window.removeEventListener("test", si, si);
	} catch {
		oi = !1;
	}
	var ci = null, li = null, ui = null;
	function di() {
		if (ui) return ui;
		var e, t = li, n = t.length, r, i = "value" in ci ? ci.value : ci.textContent, a = i.length;
		for (e = 0; e < n && t[e] === i[e]; e++);
		var o = n - e;
		for (r = 1; r <= o && t[n - r] === i[a - r]; r++);
		return ui = i.slice(e, 1 < r ? 1 - r : void 0);
	}
	function fi(e) {
		var t = e.keyCode;
		return "charCode" in e ? (e = e.charCode) === 0 && t === 13 && (e = 13) : e = t, e === 10 && (e = 13), 32 <= e || e === 13 ? e : 0;
	}
	function pi() {
		return !0;
	}
	function mi() {
		return !1;
	}
	function hi(e) {
		function t(t, n, r, i, a) {
			for (var o in this._reactName = t, this._targetInst = r, this.type = n, this.nativeEvent = i, this.target = a, this.currentTarget = null, e) e.hasOwnProperty(o) && (t = e[o], this[o] = t ? t(i) : i[o]);
			return this.isDefaultPrevented = (i.defaultPrevented == null ? !1 === i.returnValue : i.defaultPrevented) ? pi : mi, this.isPropagationStopped = mi, this;
		}
		return f(t.prototype, {
			preventDefault: function() {
				this.defaultPrevented = !0;
				var e = this.nativeEvent;
				e && (e.preventDefault ? e.preventDefault() : typeof e.returnValue != "unknown" && (e.returnValue = !1), this.isDefaultPrevented = pi);
			},
			stopPropagation: function() {
				var e = this.nativeEvent;
				e && (e.stopPropagation ? e.stopPropagation() : typeof e.cancelBubble != "unknown" && (e.cancelBubble = !0), this.isPropagationStopped = pi);
			},
			persist: function() {},
			isPersistent: pi
		}), t;
	}
	var gi = {
		eventPhase: 0,
		bubbles: 0,
		cancelable: 0,
		timeStamp: function(e) {
			return e.timeStamp || Date.now();
		},
		defaultPrevented: 0,
		isTrusted: 0
	}, _i = hi(gi), vi = f({}, gi, {
		view: 0,
		detail: 0
	}), yi = hi(vi), bi, xi, Si, Ci = f({}, vi, {
		screenX: 0,
		screenY: 0,
		clientX: 0,
		clientY: 0,
		pageX: 0,
		pageY: 0,
		ctrlKey: 0,
		shiftKey: 0,
		altKey: 0,
		metaKey: 0,
		getModifierState: sa,
		button: 0,
		buttons: 0,
		relatedTarget: function(e) {
			return e.relatedTarget === void 0 ? e.fromElement === e.srcElement ? e.toElement : e.fromElement : e.relatedTarget;
		},
		movementX: function(e) {
			return "movementX" in e ? e.movementX : (e !== Si && (Si && e.type === "mousemove" ? (bi = e.screenX - Si.screenX, xi = e.screenY - Si.screenY) : xi = bi = 0, Si = e), bi);
		},
		movementY: function(e) {
			return "movementY" in e ? e.movementY : xi;
		}
	}), wi = hi(Ci), Ti = hi(f({}, Ci, { dataTransfer: 0 })), Ei = hi(f({}, vi, { relatedTarget: 0 })), ea = hi(f({}, gi, {
		animationName: 0,
		elapsedTime: 0,
		pseudoElement: 0
	})), ta = hi(f({}, gi, { clipboardData: function(e) {
		return "clipboardData" in e ? e.clipboardData : window.clipboardData;
	} })), na = hi(f({}, gi, { data: 0 })), ra = {
		Esc: "Escape",
		Spacebar: " ",
		Left: "ArrowLeft",
		Up: "ArrowUp",
		Right: "ArrowRight",
		Down: "ArrowDown",
		Del: "Delete",
		Win: "OS",
		Menu: "ContextMenu",
		Apps: "ContextMenu",
		Scroll: "ScrollLock",
		MozPrintableKey: "Unidentified"
	}, ia = {
		8: "Backspace",
		9: "Tab",
		12: "Clear",
		13: "Enter",
		16: "Shift",
		17: "Control",
		18: "Alt",
		19: "Pause",
		20: "CapsLock",
		27: "Escape",
		32: " ",
		33: "PageUp",
		34: "PageDown",
		35: "End",
		36: "Home",
		37: "ArrowLeft",
		38: "ArrowUp",
		39: "ArrowRight",
		40: "ArrowDown",
		45: "Insert",
		46: "Delete",
		112: "F1",
		113: "F2",
		114: "F3",
		115: "F4",
		116: "F5",
		117: "F6",
		118: "F7",
		119: "F8",
		120: "F9",
		121: "F10",
		122: "F11",
		123: "F12",
		144: "NumLock",
		145: "ScrollLock",
		224: "Meta"
	}, aa = {
		Alt: "altKey",
		Control: "ctrlKey",
		Meta: "metaKey",
		Shift: "shiftKey"
	};
	function oa(e) {
		var t = this.nativeEvent;
		return t.getModifierState ? t.getModifierState(e) : (e = aa[e]) ? !!t[e] : !1;
	}
	function sa() {
		return oa;
	}
	var ca = hi(f({}, vi, {
		key: function(e) {
			if (e.key) {
				var t = ra[e.key] || e.key;
				if (t !== "Unidentified") return t;
			}
			return e.type === "keypress" ? (e = fi(e)) === 13 ? "Enter" : String.fromCharCode(e) : e.type === "keydown" || e.type === "keyup" ? ia[e.keyCode] || "Unidentified" : "";
		},
		code: 0,
		location: 0,
		ctrlKey: 0,
		shiftKey: 0,
		altKey: 0,
		metaKey: 0,
		repeat: 0,
		locale: 0,
		getModifierState: sa,
		charCode: function(e) {
			return e.type === "keypress" ? fi(e) : 0;
		},
		keyCode: function(e) {
			return e.type === "keydown" || e.type === "keyup" ? e.keyCode : 0;
		},
		which: function(e) {
			return e.type === "keypress" ? fi(e) : e.type === "keydown" || e.type === "keyup" ? e.keyCode : 0;
		}
	})), la = hi(f({}, Ci, {
		pointerId: 0,
		width: 0,
		height: 0,
		pressure: 0,
		tangentialPressure: 0,
		tiltX: 0,
		tiltY: 0,
		twist: 0,
		pointerType: 0,
		isPrimary: 0
	})), ua = hi(f({}, vi, {
		touches: 0,
		targetTouches: 0,
		changedTouches: 0,
		altKey: 0,
		metaKey: 0,
		ctrlKey: 0,
		shiftKey: 0,
		getModifierState: sa
	})), da = hi(f({}, gi, {
		propertyName: 0,
		elapsedTime: 0,
		pseudoElement: 0
	})), fa = hi(f({}, Ci, {
		deltaX: function(e) {
			return "deltaX" in e ? e.deltaX : "wheelDeltaX" in e ? -e.wheelDeltaX : 0;
		},
		deltaY: function(e) {
			return "deltaY" in e ? e.deltaY : "wheelDeltaY" in e ? -e.wheelDeltaY : "wheelDelta" in e ? -e.wheelDelta : 0;
		},
		deltaZ: 0,
		deltaMode: 0
	})), pa = hi(f({}, gi, {
		newState: 0,
		oldState: 0
	})), ma = [
		9,
		13,
		27,
		32
	], ha = ai && "CompositionEvent" in window, ga = null;
	ai && "documentMode" in document && (ga = document.documentMode);
	var _a = ai && "TextEvent" in window && !ga, va = ai && (!ha || ga && 8 < ga && 11 >= ga), ya = " ", ba = !1;
	function xa(e, t) {
		switch (e) {
			case "keyup": return ma.indexOf(t.keyCode) !== -1;
			case "keydown": return t.keyCode !== 229;
			case "keypress":
			case "mousedown":
			case "focusout": return !0;
			default: return !1;
		}
	}
	function Sa(e) {
		return typeof (e = e.detail) == "object" && "data" in e ? e.data : null;
	}
	var Ca = !1, wa = {
		color: !0,
		date: !0,
		datetime: !0,
		"datetime-local": !0,
		email: !0,
		month: !0,
		number: !0,
		password: !0,
		range: !0,
		search: !0,
		tel: !0,
		text: !0,
		time: !0,
		url: !0,
		week: !0
	};
	function Ta(e) {
		var t = e && e.nodeName && e.nodeName.toLowerCase();
		return t === "input" ? !!wa[e.type] : t === "textarea";
	}
	function Ea(e, t, n, r) {
		Er ? ei ? ei.push(r) : ei = [r] : Er = r, t = u2(t, "onChange"), 0 < t.length && (n = new _i("onChange", "change", null, n, r), e.push({
			event: n,
			listeners: t
		}));
	}
	var eo = null, to = null;
	function no(e) {
		r2(e, 0);
	}
	function ro(e) {
		if (sr(yn(e))) return e;
	}
	function io(e, t) {
		if (e === "change") return t;
	}
	var ao = !1;
	if (ai) {
		var oo;
		if (ai) {
			var so = "oninput" in document;
			if (!so) {
				var co = document.createElement("div");
				co.setAttribute("oninput", "return;"), so = typeof co.oninput == "function";
			}
			oo = so;
		} else oo = !1;
		ao = oo && (!document.documentMode || 9 < document.documentMode);
	}
	function lo() {
		eo && (eo.detachEvent("onpropertychange", uo), to = eo = null);
	}
	function uo(e) {
		if (e.propertyName === "value" && ro(to)) {
			var t = [];
			Ea(t, to, e, Tr(e)), ri(no, t);
		}
	}
	function fo(e, t, n) {
		e === "focusin" ? (lo(), eo = t, to = n, eo.attachEvent("onpropertychange", uo)) : e === "focusout" && lo();
	}
	function po(e) {
		if (e === "selectionchange" || e === "keyup" || e === "keydown") return ro(to);
	}
	function mo(e, t) {
		if (e === "click") return ro(t);
	}
	function ho(e, t) {
		if (e === "input" || e === "change") return ro(t);
	}
	var go = typeof Object.is == "function" ? Object.is : function(e, t) {
		return e === t && (e !== 0 || 1 / e == 1 / t) || e !== e && t !== t;
	};
	function _o(e, t) {
		if (go(e, t)) return !0;
		if (typeof e != "object" || !e || typeof t != "object" || !t) return !1;
		var n = Object.keys(e), r = Object.keys(t);
		if (n.length !== r.length) return !1;
		for (r = 0; r < n.length; r++) {
			var i = n[r];
			if (!we.call(t, i) || !go(e[i], t[i])) return !1;
		}
		return !0;
	}
	function vo(e) {
		for (; e && e.firstChild;) e = e.firstChild;
		return e;
	}
	function yo(e, t) {
		var n = vo(e);
		e = 0;
		for (var r; n;) {
			if (n.nodeType === 3) {
				if (r = e + n.textContent.length, e <= t && r >= t) return {
					node: n,
					offset: t - e
				};
				e = r;
			}
			e: {
				for (; n;) {
					if (n.nextSibling) {
						n = n.nextSibling;
						break e;
					}
					n = n.parentNode;
				}
				n = void 0;
			}
			n = vo(n);
		}
	}
	function bo(e, t) {
		return e && t ? e === t ? !0 : e && e.nodeType === 3 ? !1 : t && t.nodeType === 3 ? bo(e, t.parentNode) : "contains" in e ? e.contains(t) : e.compareDocumentPosition ? !!(e.compareDocumentPosition(t) & 16) : !1 : !1;
	}
	function xo(e) {
		e = e != null && e.ownerDocument != null && e.ownerDocument.defaultView != null ? e.ownerDocument.defaultView : window;
		for (var t = cr(e.document); t instanceof e.HTMLIFrameElement;) {
			try {
				var n = typeof t.contentWindow.location.href == "string";
			} catch {
				n = !1;
			}
			if (n) e = t.contentWindow;
			else break;
			t = cr(e.document);
		}
		return t;
	}
	function So(e) {
		var t = e && e.nodeName && e.nodeName.toLowerCase();
		return t && (t === "input" && (e.type === "text" || e.type === "search" || e.type === "tel" || e.type === "url" || e.type === "password") || t === "textarea" || e.contentEditable === "true");
	}
	var Co = ai && "documentMode" in document && 11 >= document.documentMode, L = null, wo = null, To = null, Eo = !1;
	function es(e, t, n) {
		var r = n.window === n ? n.document : n.nodeType === 9 ? n : n.ownerDocument;
		Eo || L == null || L !== cr(r) || (r = L, "selectionStart" in r && So(r) ? r = {
			start: r.selectionStart,
			end: r.selectionEnd
		} : (r = (r.ownerDocument && r.ownerDocument.defaultView || window).getSelection(), r = {
			anchorNode: r.anchorNode,
			anchorOffset: r.anchorOffset,
			focusNode: r.focusNode,
			focusOffset: r.focusOffset
		}), To && _o(To, r) || (To = r, r = u2(wo, "onSelect"), 0 < r.length && (t = new _i("onSelect", "select", null, t, n), e.push({
			event: t,
			listeners: r
		}), t.target = L)));
	}
	function ts(e, t) {
		var n = {};
		return n[e.toLowerCase()] = t.toLowerCase(), n["Webkit" + e] = "webkit" + t, n["Moz" + e] = "moz" + t, n;
	}
	var ns = {
		animationend: ts("Animation", "AnimationEnd"),
		animationiteration: ts("Animation", "AnimationIteration"),
		animationstart: ts("Animation", "AnimationStart"),
		transitionrun: ts("Transition", "TransitionRun"),
		transitionstart: ts("Transition", "TransitionStart"),
		transitioncancel: ts("Transition", "TransitionCancel"),
		transitionend: ts("Transition", "TransitionEnd")
	}, rs = {}, is = {};
	ai && (is = document.createElement("div").style, "AnimationEvent" in window || (delete ns.animationend.animation, delete ns.animationiteration.animation, delete ns.animationstart.animation), "TransitionEvent" in window || delete ns.transitionend.transition);
	function as(e) {
		if (rs[e]) return rs[e];
		if (!ns[e]) return e;
		var t = ns[e], n;
		for (n in t) if (t.hasOwnProperty(n) && n in is) return rs[e] = t[n];
		return e;
	}
	var os = as("animationend"), ss = as("animationiteration"), cs = as("animationstart"), ls = as("transitionrun"), us = as("transitionstart"), ds = as("transitioncancel"), fs = as("transitionend"), ps = /* @__PURE__ */ new Map(), ms = "abort auxClick beforeToggle cancel canPlay canPlayThrough click close contextMenu copy cut drag dragEnd dragEnter dragExit dragLeave dragOver dragStart drop durationChange emptied encrypted ended error gotPointerCapture input invalid keyDown keyPress keyUp load loadedData loadedMetadata loadStart lostPointerCapture mouseDown mouseMove mouseOut mouseOver mouseUp paste pause play playing pointerCancel pointerDown pointerMove pointerOut pointerOver pointerUp progress rateChange reset resize seeked seeking stalled submit suspend timeUpdate touchCancel touchEnd touchStart volumeChange scroll toggle touchMove waiting wheel".split(" ");
	ms.push("scrollEnd");
	function hs(e, t) {
		ps.set(e, t), Cn(t, [e]);
	}
	var gs = typeof reportError == "function" ? reportError : function(e) {
		if (typeof window == "object" && typeof window.ErrorEvent == "function") {
			var t = new window.ErrorEvent("error", {
				bubbles: !0,
				cancelable: !0,
				message: typeof e == "object" && e && typeof e.message == "string" ? String(e.message) : String(e),
				error: e
			});
			if (!window.dispatchEvent(t)) return;
		} else if (typeof process == "object" && typeof process.emit == "function") {
			process.emit("uncaughtException", e);
			return;
		}
		console.error(e);
	}, _s = [], vs = 0, ys = 0;
	function bs() {
		for (var e = vs, t = ys = vs = 0; t < e;) {
			var n = _s[t];
			_s[t++] = null;
			var r = _s[t];
			_s[t++] = null;
			var i = _s[t];
			_s[t++] = null;
			var a = _s[t];
			if (_s[t++] = null, r !== null && i !== null) {
				var o = r.pending;
				o === null ? i.next = i : (i.next = o.next, o.next = i), r.pending = i;
			}
			a !== 0 && ws(n, i, a);
		}
	}
	function xs(e, t, n, r) {
		_s[vs++] = e, _s[vs++] = t, _s[vs++] = n, _s[vs++] = r, ys |= r, e.lanes |= r, (e = e.alternate) !== null && (e.lanes |= r);
	}
	function Ss(e, t, n, r) {
		return xs(e, t, n, r), Ts(e);
	}
	function Cs(e, t) {
		return xs(e, null, null, t), Ts(e);
	}
	function ws(e, t, n) {
		e.lanes |= n;
		var r = e.alternate;
		r !== null && (r.lanes |= n);
		for (var i = !1, a = e.return; a !== null;) a.childLanes |= n, (r = a.alternate) !== null && (r.childLanes |= n), a.tag === 22 && ((e = a.stateNode) === null || e._visibility & 1 || (i = !0)), e = a, a = a.return;
		return e.tag === 3 ? (a = e.stateNode, i && t !== null && (i = 31 - mt(n), e = a.hiddenUpdates, (r = e[i]) === null ? e[i] = [t] : r.push(t), t.lane = n | 536870912), a) : null;
	}
	function Ts(e) {
		if (50 < E0) throw E0 = 0, ev = null, Error(i(185));
		for (var t = e.return; t !== null;) e = t, t = e.return;
		return e.tag === 3 ? e.stateNode : null;
	}
	var Es = {};
	function ec(e, t, n, r) {
		this.tag = e, this.key = n, this.sibling = this.child = this.return = this.stateNode = this.type = this.elementType = null, this.index = 0, this.refCleanup = this.ref = null, this.pendingProps = t, this.dependencies = this.memoizedState = this.updateQueue = this.memoizedProps = null, this.mode = r, this.subtreeFlags = this.flags = 0, this.deletions = null, this.childLanes = this.lanes = 0, this.alternate = null;
	}
	function tc(e, t, n, r) {
		return new ec(e, t, n, r);
	}
	function nc(e) {
		return !(!(e = e.prototype) || !e.isReactComponent);
	}
	function rc(e, t) {
		var n = e.alternate;
		return n === null ? (n = tc(e.tag, t, e.key, e.mode), n.elementType = e.elementType, n.type = e.type, n.stateNode = e.stateNode, n.alternate = e, e.alternate = n) : (n.pendingProps = t, n.type = e.type, n.flags = 0, n.subtreeFlags = 0, n.deletions = null), n.flags = e.flags & 65011712, n.childLanes = e.childLanes, n.lanes = e.lanes, n.child = e.child, n.memoizedProps = e.memoizedProps, n.memoizedState = e.memoizedState, n.updateQueue = e.updateQueue, t = e.dependencies, n.dependencies = t === null ? null : {
			lanes: t.lanes,
			firstContext: t.firstContext
		}, n.sibling = e.sibling, n.index = e.index, n.ref = e.ref, n.refCleanup = e.refCleanup, n;
	}
	function ic(e, t) {
		e.flags &= 65011714;
		var n = e.alternate;
		return n === null ? (e.childLanes = 0, e.lanes = t, e.child = null, e.subtreeFlags = 0, e.memoizedProps = null, e.memoizedState = null, e.updateQueue = null, e.dependencies = null, e.stateNode = null) : (e.childLanes = n.childLanes, e.lanes = n.lanes, e.child = n.child, e.subtreeFlags = 0, e.deletions = null, e.memoizedProps = n.memoizedProps, e.memoizedState = n.memoizedState, e.updateQueue = n.updateQueue, e.type = n.type, t = n.dependencies, e.dependencies = t === null ? null : {
			lanes: t.lanes,
			firstContext: t.firstContext
		}), e;
	}
	function ac(e, t, n, r, a, o) {
		var s = 0;
		if (r = e, typeof e == "function") nc(e) && (s = 1);
		else if (typeof e == "string") s = function(e, t, n) {
			if (n === 1 || t.itemProp != null) return !1;
			switch (e) {
				case "meta":
				case "title": return !0;
				case "style":
					if (typeof t.precedence != "string" || typeof t.href != "string" || t.href === "") break;
					return !0;
				case "link":
					if (typeof t.rel != "string" || typeof t.href != "string" || t.href === "" || t.onLoad || t.onError) break;
					return t.rel !== "stylesheet" || (e = t.disabled, typeof t.precedence == "string" && e == null);
				case "script": if (t.async && typeof t.async != "function" && typeof t.async != "symbol" && !t.onLoad && !t.onError && t.src && typeof t.src == "string") return !0;
			}
			return !1;
		}(e, n, le.current) ? 26 : e === "html" || e === "head" || e === "body" ? 27 : 5;
		else e: switch (e) {
			case T: return e = tc(31, n, t, a), e.elementType = T, e.lanes = o, e;
			case _: return oc(n.children, a, o, t);
			case v:
				s = 8, a |= 24;
				break;
			case y: return e = tc(12, n, t, a | 2), e.elementType = y, e.lanes = o, e;
			case C: return e = tc(13, n, t, a), e.elementType = C, e.lanes = o, e;
			case ee: return e = tc(19, n, t, a), e.elementType = ee, e.lanes = o, e;
			default:
				if (typeof e == "object" && e) switch (e.$$typeof) {
					case x:
						s = 10;
						break e;
					case b:
						s = 9;
						break e;
					case S:
						s = 11;
						break e;
					case te:
						s = 14;
						break e;
					case w:
						s = 16, r = null;
						break e;
				}
				s = 29, n = Error(i(130, e === null ? "null" : typeof e, "")), r = null;
		}
		return t = tc(s, n, t, a), t.elementType = e, t.type = r, t.lanes = o, t;
	}
	function oc(e, t, n, r) {
		return e = tc(7, e, r, t), e.lanes = n, e;
	}
	function sc(e, t, n) {
		return e = tc(6, e, null, t), e.lanes = n, e;
	}
	function cc(e) {
		var t = tc(18, null, null, 0);
		return t.stateNode = e, t;
	}
	function lc(e, t, n) {
		return t = tc(4, e.children === null ? [] : e.children, e.key, t), t.lanes = n, t.stateNode = {
			containerInfo: e.containerInfo,
			pendingChildren: null,
			implementation: e.implementation
		}, t;
	}
	var uc = /* @__PURE__ */ new WeakMap();
	function dc(e, t) {
		if (typeof e == "object" && e) {
			var n = uc.get(e);
			return n === void 0 ? (t = {
				value: e,
				source: t,
				stack: Ce(t)
			}, uc.set(e, t), t) : n;
		}
		return {
			value: e,
			source: t,
			stack: Ce(t)
		};
	}
	var fc = [], pc = 0, mc = null, hc = 0, gc = [], _c = 0, vc = null, yc = 1, bc = "";
	function xc(e, t) {
		fc[pc++] = hc, fc[pc++] = mc, mc = e, hc = t;
	}
	function Sc(e, t, n) {
		gc[_c++] = yc, gc[_c++] = bc, gc[_c++] = vc, vc = e;
		var r = yc;
		e = bc;
		var i = 32 - mt(r) - 1;
		r &= ~(1 << i), n += 1;
		var a = 32 - mt(t) + i;
		if (30 < a) {
			var o = i - i % 5;
			a = (r & (1 << o) - 1).toString(32), r >>= o, i -= o, yc = 1 << 32 - mt(t) + i | n << i | r, bc = a + e;
		} else yc = 1 << a | n << i | r, bc = e;
	}
	function Cc(e) {
		e.return !== null && (xc(e, 1), Sc(e, 1, 0));
	}
	function wc(e) {
		for (; e === mc;) mc = fc[--pc], fc[pc] = null, hc = fc[--pc], fc[pc] = null;
		for (; e === vc;) vc = gc[--_c], gc[_c] = null, bc = gc[--_c], gc[_c] = null, yc = gc[--_c], gc[_c] = null;
	}
	function Tc(e, t) {
		gc[_c++] = yc, gc[_c++] = bc, gc[_c++] = vc, yc = t.id, bc = t.overflow, vc = e;
	}
	var Ec = null, el = null, R = !1, tl = null, nl = !1, rl = Error(i(519));
	function il(e) {
		throw ul(dc(Error(i(418, 1 < arguments.length && arguments[1] !== void 0 && arguments[1] ? "text" : "HTML", "")), e)), rl;
	}
	function al(e) {
		var t = e.stateNode, n = e.type, r = e.memoizedProps;
		switch (t[N] = e, t[ln] = r, n) {
			case "dialog":
				Q("cancel", t), Q("close", t);
				break;
			case "iframe":
			case "object":
			case "embed":
				Q("load", t);
				break;
			case "video":
			case "audio":
				for (n = 0; n < t2.length; n++) Q(t2[n], t);
				break;
			case "source":
				Q("error", t);
				break;
			case "img":
			case "image":
			case "link":
				Q("error", t), Q("load", t);
				break;
			case "details":
				Q("toggle", t);
				break;
			case "input":
				Q("invalid", t), fr(t, r.value, r.defaultValue, r.checked, r.defaultChecked, r.type, r.name, !0);
				break;
			case "select":
				Q("invalid", t);
				break;
			case "textarea": Q("invalid", t), gr(t, r.value, r.defaultValue, r.children);
		}
		typeof (n = r.children) != "string" && typeof n != "number" && typeof n != "bigint" || t.textContent === "" + n || !0 === r.suppressHydrationWarning || g2(t.textContent, n) ? (r.popover != null && (Q("beforetoggle", t), Q("toggle", t)), r.onScroll != null && Q("scroll", t), r.onScrollEnd != null && Q("scrollend", t), r.onClick != null && (t.onclick = I), t = !0) : t = !1, t || il(e, !0);
	}
	function ol(e) {
		for (Ec = e.return; Ec;) switch (Ec.tag) {
			case 5:
			case 31:
			case 13:
				nl = !1;
				return;
			case 27:
			case 3:
				nl = !0;
				return;
			default: Ec = Ec.return;
		}
	}
	function sl(e) {
		if (e !== Ec) return !1;
		if (!R) return ol(e), R = !0, !1;
		var t = e.tag, n;
		if ((n = t !== 3 && t !== 27) && ((n = t === 5) && (n = e.type, n = n === "form" || n === "button" || E2(e.type, e.memoizedProps)), n = !n), n && el && il(e), ol(e), t === 13) {
			if (e = e.memoizedState, !(e = e === null ? null : e.dehydrated)) throw Error(i(317));
			el = v4(e);
		} else if (t === 31) {
			if (e = e.memoizedState, !(e = e === null ? null : e.dehydrated)) throw Error(i(317));
			el = v4(e);
		} else t === 27 ? (t = el, o4(e.type) ? (e = _4, _4 = null, el = e) : el = t) : el = Ec ? g4(e.stateNode.nextSibling) : null;
		return !0;
	}
	function cl() {
		el = Ec = null, R = !1;
	}
	function ll() {
		var e = tl;
		return e !== null && (f0 === null ? f0 = e : f0.push.apply(f0, e), tl = null), e;
	}
	function ul(e) {
		tl === null ? tl = [e] : tl.push(e);
	}
	var dl = ce(null), fl = null, pl = null;
	function ml(e, t, n) {
		M(dl, t._currentValue), t._currentValue = n;
	}
	function hl(e) {
		e._currentValue = dl.current, j(dl);
	}
	function gl(e, t, n) {
		for (; e !== null;) {
			var r = e.alternate;
			if ((e.childLanes & t) === t ? r !== null && (r.childLanes & t) !== t && (r.childLanes |= t) : (e.childLanes |= t, r !== null && (r.childLanes |= t)), e === n) break;
			e = e.return;
		}
	}
	function _l(e, t, n, r) {
		var a = e.child;
		for (a !== null && (a.return = e); a !== null;) {
			var o = a.dependencies;
			if (o !== null) {
				var s = a.child;
				o = o.firstContext;
				e: for (; o !== null;) {
					var c = o;
					o = a;
					for (var l = 0; l < t.length; l++) if (c.context === t[l]) {
						o.lanes |= n, (c = o.alternate) !== null && (c.lanes |= n), gl(o.return, n, e), r || (s = null);
						break e;
					}
					o = c.next;
				}
			} else if (a.tag === 18) {
				if ((s = a.return) === null) throw Error(i(341));
				s.lanes |= n, (o = s.alternate) !== null && (o.lanes |= n), gl(s, n, e), s = null;
			} else s = a.child;
			if (s !== null) s.return = a;
			else for (s = a; s !== null;) {
				if (s === e) {
					s = null;
					break;
				}
				if ((a = s.sibling) !== null) {
					a.return = s.return, s = a;
					break;
				}
				s = s.return;
			}
			a = s;
		}
	}
	function vl(e, t, n, r) {
		e = null;
		for (var a = t, o = !1; a !== null;) {
			if (!o) {
				if (a.flags & 524288) o = !0;
				else if (a.flags & 262144) break;
			}
			if (a.tag === 10) {
				var s = a.alternate;
				if (s === null) throw Error(i(387));
				if ((s = s.memoizedProps) !== null) {
					var c = a.type;
					go(a.pendingProps.value, s.value) || (e === null ? e = [c] : e.push(c));
				}
			} else if (a === fe.current) {
				if ((s = a.alternate) === null) throw Error(i(387));
				s.memoizedState.memoizedState !== a.memoizedState.memoizedState && (e === null ? e = [S3] : e.push(S3));
			}
			a = a.return;
		}
		e !== null && _l(t, e, n, r), t.flags |= 262144;
	}
	function yl(e) {
		for (e = e.firstContext; e !== null;) {
			if (!go(e.context._currentValue, e.memoizedValue)) return !0;
			e = e.next;
		}
		return !1;
	}
	function bl(e) {
		fl = e, pl = null, (e = e.dependencies) !== null && (e.firstContext = null);
	}
	function xl(e) {
		return Cl(fl, e);
	}
	function Sl(e, t) {
		return fl === null && bl(e), Cl(e, t);
	}
	function Cl(e, t) {
		var n = t._currentValue;
		if (t = {
			context: t,
			memoizedValue: n,
			next: null
		}, pl === null) {
			if (e === null) throw Error(i(308));
			pl = t, e.dependencies = {
				lanes: 0,
				firstContext: t
			}, e.flags |= 524288;
		} else pl = pl.next = t;
		return n;
	}
	var wl = typeof AbortController < "u" ? AbortController : function() {
		var e = [], t = this.signal = {
			aborted: !1,
			addEventListener: function(t, n) {
				e.push(n);
			}
		};
		this.abort = function() {
			t.aborted = !0, e.forEach(function(e) {
				return e();
			});
		};
	}, Tl = t.unstable_scheduleCallback, El = t.unstable_NormalPriority, eu = {
		$$typeof: x,
		Consumer: null,
		Provider: null,
		_currentValue: null,
		_currentValue2: null,
		_threadCount: 0
	};
	function tu() {
		return {
			controller: new wl(),
			data: /* @__PURE__ */ new Map(),
			refCount: 0
		};
	}
	function nu(e) {
		e.refCount--, e.refCount === 0 && Tl(El, function() {
			e.controller.abort();
		});
	}
	var ru = null, iu = 0, au = 0, ou = null;
	function su() {
		if (--iu === 0 && ru !== null) {
			ou !== null && (ou.status = "fulfilled");
			var e = ru;
			ru = null, au = 0, ou = null;
			for (var t = 0; t < e.length; t++) (0, e[t])();
		}
	}
	function cu(e, t) {
		var n = [], r = {
			status: "pending",
			value: null,
			reason: null,
			then: function(e) {
				n.push(e);
			}
		};
		return e.then(function() {
			r.status = "fulfilled", r.value = t;
			for (var e = 0; e < n.length; e++) (0, n[e])(t);
		}, function(e) {
			for (r.status = "rejected", r.reason = e, e = 0; e < n.length; e++) (0, n[e])(void 0);
		}), r;
	}
	var lu = k.S;
	k.S = function(e, t) {
		h0 = nt(), typeof t == "object" && t && typeof t.then == "function" && function(e, t) {
			if (ru === null) {
				var n = ru = [];
				iu = 0, au = Cy(), ou = {
					status: "pending",
					value: void 0,
					then: function(e) {
						n.push(e);
					}
				};
			}
			return iu++, t.then(su, su), t;
		}(e, t), lu !== null && lu(e, t);
	};
	var uu = ce(null);
	function du() {
		var e = uu.current;
		return e === null ? q.pooledCache : e;
	}
	function fu(e, t) {
		t === null ? M(uu, uu.current) : M(uu, t.pool);
	}
	function pu() {
		var e = du();
		return e === null ? null : {
			parent: eu._currentValue,
			pool: e
		};
	}
	var mu = Error(i(460)), hu = Error(i(474)), gu = Error(i(542)), _u = { then: function() {} };
	function vu(e) {
		return (e = e.status) === "fulfilled" || e === "rejected";
	}
	function yu(e, t, n) {
		switch ((n = e[n]) === void 0 ? e.push(t) : n !== t && (t.then(I, I), t = n), t.status) {
			case "fulfilled": return t.value;
			case "rejected": throw e = t.reason, Su(e), e;
			default:
				if (typeof t.status == "string") t.then(I, I);
				else {
					if ((e = q) !== null && 100 < e.shellSuspendCounter) throw Error(i(482));
					e = t, e.status = "pending", e.then(function(e) {
						if (t.status === "pending") {
							var n = t;
							n.status = "fulfilled", n.value = e;
						}
					}, function(e) {
						if (t.status === "pending") {
							var n = t;
							n.status = "rejected", n.reason = e;
						}
					});
				}
				switch (t.status) {
					case "fulfilled": return t.value;
					case "rejected": throw e = t.reason, Su(e), e;
				}
				throw z = t, mu;
		}
	}
	function bu(e) {
		try {
			return (0, e._init)(e._payload);
		} catch (e) {
			throw typeof e == "object" && e && typeof e.then == "function" ? (z = e, mu) : e;
		}
	}
	var z = null;
	function xu() {
		if (z === null) throw Error(i(459));
		var e = z;
		return z = null, e;
	}
	function Su(e) {
		if (e === mu || e === gu) throw Error(i(483));
	}
	var Cu = null, wu = 0;
	function Tu(e) {
		var t = wu;
		return wu += 1, Cu === null && (Cu = []), yu(Cu, e, t);
	}
	function Eu(e, t) {
		t = t.props.ref, e.ref = t === void 0 ? null : t;
	}
	function ed(e, t) {
		throw t.$$typeof === m ? Error(i(525)) : (e = Object.prototype.toString.call(t), Error(i(31, e === "[object Object]" ? "object with keys {" + Object.keys(t).join(", ") + "}" : e)));
	}
	function td(e) {
		function t(t, n) {
			if (e) {
				var r = t.deletions;
				r === null ? (t.deletions = [n], t.flags |= 16) : r.push(n);
			}
		}
		function n(n, r) {
			if (!e) return null;
			for (; r !== null;) t(n, r), r = r.sibling;
			return null;
		}
		function r(e) {
			for (var t = /* @__PURE__ */ new Map(); e !== null;) e.key === null ? t.set(e.index, e) : t.set(e.key, e), e = e.sibling;
			return t;
		}
		function a(e, t) {
			return e = rc(e, t), e.index = 0, e.sibling = null, e;
		}
		function o(t, n, r) {
			return t.index = r, e ? (r = t.alternate) === null || (r = r.index) < n ? (t.flags |= 67108866, n) : r : (t.flags |= 1048576, n);
		}
		function s(t) {
			return e && t.alternate === null && (t.flags |= 67108866), t;
		}
		function c(e, t, n, r) {
			return t = t === null || t.tag !== 6 ? sc(n, e.mode, r) : a(t, n), t.return = e, t;
		}
		function l(e, t, n, r) {
			var i = n.type;
			return i === _ ? d(e, t, n.props.children, r, n.key) : (t = t !== null && (t.elementType === i || typeof i == "object" && i && i.$$typeof === w && bu(i) === t.type) ? a(t, n.props) : ac(n.type, n.key, n.props, null, e.mode, r), Eu(t, n), t.return = e, t);
		}
		function u(e, t, n, r) {
			return t = t === null || t.tag !== 4 || t.stateNode.containerInfo !== n.containerInfo || t.stateNode.implementation !== n.implementation ? lc(n, e.mode, r) : a(t, n.children || []), t.return = e, t;
		}
		function d(e, t, n, r, i) {
			return t = t === null || t.tag !== 7 ? oc(n, e.mode, r, i) : a(t, n), t.return = e, t;
		}
		function f(e, t, n) {
			if (typeof t == "string" && t !== "" || typeof t == "number" || typeof t == "bigint") return t = sc("" + t, e.mode, n), t.return = e, t;
			if (typeof t == "object" && t) {
				switch (t.$$typeof) {
					case h: return n = ac(t.type, t.key, t.props, null, e.mode, n), Eu(n, t), n.return = e, n;
					case g: return t = lc(t, e.mode, n), t.return = e, t;
					case w: return t = bu(t), f(e, t, n);
				}
				if (ie(t) || ne(t)) return t = oc(t, e.mode, n, null), t.return = e, t;
				if (typeof t.then == "function") return f(e, Tu(t), n);
				if (t.$$typeof === x) return f(e, Sl(e, t), n);
				ed(e, t);
			}
			return null;
		}
		function p(e, t, n, r) {
			var i = t === null ? null : t.key;
			if (typeof n == "string" && n !== "" || typeof n == "number" || typeof n == "bigint") return i === null ? c(e, t, "" + n, r) : null;
			if (typeof n == "object" && n) {
				switch (n.$$typeof) {
					case h: return n.key === i ? l(e, t, n, r) : null;
					case g: return n.key === i ? u(e, t, n, r) : null;
					case w: return n = bu(n), p(e, t, n, r);
				}
				if (ie(n) || ne(n)) return i === null ? d(e, t, n, r, null) : null;
				if (typeof n.then == "function") return p(e, t, Tu(n), r);
				if (n.$$typeof === x) return p(e, t, Sl(e, n), r);
				ed(e, n);
			}
			return null;
		}
		function m(e, t, n, r, i) {
			if (typeof r == "string" && r !== "" || typeof r == "number" || typeof r == "bigint") return e = e.get(n) || null, c(t, e, "" + r, i);
			if (typeof r == "object" && r) {
				switch (r.$$typeof) {
					case h: return e = e.get(r.key === null ? n : r.key) || null, l(t, e, r, i);
					case g: return e = e.get(r.key === null ? n : r.key) || null, u(t, e, r, i);
					case w: return r = bu(r), m(e, t, n, r, i);
				}
				if (ie(r) || ne(r)) return e = e.get(n) || null, d(t, e, r, i, null);
				if (typeof r.then == "function") return m(e, t, n, Tu(r), i);
				if (r.$$typeof === x) return m(e, t, n, Sl(t, r), i);
				ed(t, r);
			}
			return null;
		}
		function v(c, l, u, d) {
			if (typeof u == "object" && u && u.type === _ && u.key === null && (u = u.props.children), typeof u == "object" && u) {
				switch (u.$$typeof) {
					case h:
						e: {
							for (var y = u.key; l !== null;) {
								if (l.key === y) {
									if ((y = u.type) === _) {
										if (l.tag === 7) {
											n(c, l.sibling), d = a(l, u.props.children), d.return = c, c = d;
											break e;
										}
									} else if (l.elementType === y || typeof y == "object" && y && y.$$typeof === w && bu(y) === l.type) {
										n(c, l.sibling), d = a(l, u.props), Eu(d, u), d.return = c, c = d;
										break e;
									}
									n(c, l);
									break;
								}
								t(c, l), l = l.sibling;
							}
							u.type === _ ? d = oc(u.props.children, c.mode, d, u.key) : (d = ac(u.type, u.key, u.props, null, c.mode, d), Eu(d, u)), d.return = c, c = d;
						}
						return s(c);
					case g:
						e: {
							for (y = u.key; l !== null;) {
								if (l.key === y) {
									if (l.tag === 4 && l.stateNode.containerInfo === u.containerInfo && l.stateNode.implementation === u.implementation) {
										n(c, l.sibling), d = a(l, u.children || []), d.return = c, c = d;
										break e;
									}
									n(c, l);
									break;
								}
								t(c, l), l = l.sibling;
							}
							d = lc(u, c.mode, d), d.return = c, c = d;
						}
						return s(c);
					case w: return u = bu(u), v(c, l, u, d);
				}
				if (ie(u)) return function(i, a, s, c) {
					for (var l = null, u = null, d = a, h = a = 0, g = null; d !== null && h < s.length; h++) {
						d.index > h ? (g = d, d = null) : g = d.sibling;
						var _ = p(i, d, s[h], c);
						if (_ === null) {
							d === null && (d = g);
							break;
						}
						e && d && _.alternate === null && t(i, d), a = o(_, a, h), u === null ? l = _ : u.sibling = _, u = _, d = g;
					}
					if (h === s.length) return n(i, d), R && xc(i, h), l;
					if (d === null) {
						for (; h < s.length; h++) (d = f(i, s[h], c)) !== null && (a = o(d, a, h), u === null ? l = d : u.sibling = d, u = d);
						return R && xc(i, h), l;
					}
					for (d = r(d); h < s.length; h++) (g = m(d, i, h, s[h], c)) !== null && (e && g.alternate !== null && d.delete(g.key === null ? h : g.key), a = o(g, a, h), u === null ? l = g : u.sibling = g, u = g);
					return e && d.forEach(function(e) {
						return t(i, e);
					}), R && xc(i, h), l;
				}(c, l, u, d);
				if (ne(u)) {
					if (typeof (y = ne(u)) != "function") throw Error(i(150));
					return u = y.call(u), function(a, s, c, l) {
						if (c == null) throw Error(i(151));
						for (var u = null, d = null, h = s, g = s = 0, _ = null, v = c.next(); h !== null && !v.done; g++, v = c.next()) {
							h.index > g ? (_ = h, h = null) : _ = h.sibling;
							var y = p(a, h, v.value, l);
							if (y === null) {
								h === null && (h = _);
								break;
							}
							e && h && y.alternate === null && t(a, h), s = o(y, s, g), d === null ? u = y : d.sibling = y, d = y, h = _;
						}
						if (v.done) return n(a, h), R && xc(a, g), u;
						if (h === null) {
							for (; !v.done; g++, v = c.next()) (v = f(a, v.value, l)) !== null && (s = o(v, s, g), d === null ? u = v : d.sibling = v, d = v);
							return R && xc(a, g), u;
						}
						for (h = r(h); !v.done; g++, v = c.next()) (v = m(h, a, g, v.value, l)) !== null && (e && v.alternate !== null && h.delete(v.key === null ? g : v.key), s = o(v, s, g), d === null ? u = v : d.sibling = v, d = v);
						return e && h.forEach(function(e) {
							return t(a, e);
						}), R && xc(a, g), u;
					}(c, l, u, d);
				}
				if (typeof u.then == "function") return v(c, l, Tu(u), d);
				if (u.$$typeof === x) return v(c, l, Sl(c, u), d);
				ed(c, u);
			}
			return typeof u == "string" && u !== "" || typeof u == "number" || typeof u == "bigint" ? (u = "" + u, l !== null && l.tag === 6 ? (n(c, l.sibling), d = a(l, u)) : (n(c, l), d = sc(u, c.mode, d)), d.return = c, c = d, s(c)) : n(c, l);
		}
		return function(e, t, n, r) {
			try {
				wu = 0;
				var i = v(e, t, n, r);
				return Cu = null, i;
			} catch (t) {
				if (t === mu || t === gu) throw t;
				var a = tc(29, t, null, e.mode);
				return a.lanes = r, a.return = e, a;
			}
		};
	}
	var nd = td(!0), rd = td(!1), id = !1;
	function ad(e) {
		e.updateQueue = {
			baseState: e.memoizedState,
			firstBaseUpdate: null,
			lastBaseUpdate: null,
			shared: {
				pending: null,
				lanes: 0,
				hiddenCallbacks: null
			},
			callbacks: null
		};
	}
	function od(e, t) {
		e = e.updateQueue, t.updateQueue === e && (t.updateQueue = {
			baseState: e.baseState,
			firstBaseUpdate: e.firstBaseUpdate,
			lastBaseUpdate: e.lastBaseUpdate,
			shared: e.shared,
			callbacks: null
		});
	}
	function sd(e) {
		return {
			lane: e,
			tag: 0,
			payload: null,
			callback: null,
			next: null
		};
	}
	function cd(e, t, n) {
		var r = e.updateQueue;
		if (r === null) return null;
		if (r = r.shared, K & 2) {
			var i = r.pending;
			return i === null ? t.next = t : (t.next = i.next, i.next = t), r.pending = t, t = Ts(e), ws(e, null, n), t;
		}
		return xs(e, r, t, n), Ts(e);
	}
	function ld(e, t, n) {
		if ((t = t.updateQueue) !== null && (t = t.shared, n & 4194048)) {
			var r = t.lanes;
			r &= e.pendingLanes, n |= r, t.lanes = n, tn(e, n);
		}
	}
	function ud(e, t) {
		var n = e.updateQueue, r = e.alternate;
		if (r !== null && (r = r.updateQueue, n === r)) {
			var i = null, a = null;
			if ((n = n.firstBaseUpdate) !== null) {
				do {
					var o = {
						lane: n.lane,
						tag: n.tag,
						payload: n.payload,
						callback: null,
						next: null
					};
					a === null ? i = a = o : a = a.next = o, n = n.next;
				} while (n !== null);
				a === null ? i = a = t : a = a.next = t;
			} else i = a = t;
			n = {
				baseState: r.baseState,
				firstBaseUpdate: i,
				lastBaseUpdate: a,
				shared: r.shared,
				callbacks: r.callbacks
			}, e.updateQueue = n;
		} else (e = n.lastBaseUpdate) === null ? n.firstBaseUpdate = t : e.next = t, n.lastBaseUpdate = t;
	}
	var dd = !1;
	function fd() {
		if (dd) {
			var e = ou;
			if (e !== null) throw e;
		}
	}
	function pd(e, t, n, r) {
		dd = !1;
		var i = e.updateQueue;
		id = !1;
		var a = i.firstBaseUpdate, o = i.lastBaseUpdate, s = i.shared.pending;
		if (s !== null) {
			i.shared.pending = null;
			var c = s, l = c.next;
			c.next = null, o === null ? a = l : o.next = l, o = c;
			var u = e.alternate;
			u !== null && (u = u.updateQueue, (s = u.lastBaseUpdate) !== o && (s === null ? u.firstBaseUpdate = l : s.next = l, u.lastBaseUpdate = c));
		}
		if (a !== null) {
			var d = i.baseState;
			o = 0, u = l = c = null, s = a;
			do {
				var p = s.lane & -536870913, m = p !== s.lane;
				if (m ? (Y & p) === p : (r & p) === p) {
					p !== 0 && p === au && (dd = !0), u !== null && (u = u.next = {
						lane: 0,
						tag: s.tag,
						payload: s.payload,
						callback: null,
						next: null
					});
					e: {
						var h = e, g = s;
						p = t;
						var _ = n;
						switch (g.tag) {
							case 1:
								if (typeof (h = g.payload) == "function") {
									d = h.call(_, d, p);
									break e;
								}
								d = h;
								break e;
							case 3: h.flags = h.flags & -65537 | 128;
							case 0:
								if (h = g.payload, (p = typeof h == "function" ? h.call(_, d, p) : h) == null) break e;
								d = f({}, d, p);
								break e;
							case 2: id = !0;
						}
					}
					(p = s.callback) !== null && (e.flags |= 64, m && (e.flags |= 8192), (m = i.callbacks) === null ? i.callbacks = [p] : m.push(p));
				} else m = {
					lane: p,
					tag: s.tag,
					payload: s.payload,
					callback: s.callback,
					next: null
				}, u === null ? (l = u = m, c = d) : u = u.next = m, o |= p;
				if ((s = s.next) === null) {
					if ((s = i.shared.pending) === null) break;
					m = s, s = m.next, m.next = null, i.lastBaseUpdate = m, i.shared.pending = null;
				}
			} while (1);
			u === null && (c = d), i.baseState = c, i.firstBaseUpdate = l, i.lastBaseUpdate = u, a === null && (i.shared.lanes = 0), o0 |= o, e.lanes = o, e.memoizedState = d;
		}
	}
	function md(e, t) {
		if (typeof e != "function") throw Error(i(191, e));
		e.call(t);
	}
	function hd(e, t) {
		var n = e.callbacks;
		if (n !== null) for (e.callbacks = null, e = 0; e < n.length; e++) md(n[e], t);
	}
	var gd = ce(null), _d = ce(0);
	function vd(e, t) {
		e = i0, M(_d, e), M(gd, t), i0 = e | t.baseLanes;
	}
	function yd() {
		M(_d, i0), M(gd, gd.current);
	}
	function bd() {
		i0 = _d.current, j(gd), j(_d);
	}
	var xd = ce(null), Sd = null;
	function Cd(e) {
		var t = e.alternate;
		M(tf, tf.current & 1), M(xd, e), Sd === null && (t === null || gd.current !== null || t.memoizedState !== null) && (Sd = e);
	}
	function wd(e) {
		M(tf, tf.current), M(xd, e), Sd === null && (Sd = e);
	}
	function Td(e) {
		e.tag === 22 ? (M(tf, tf.current), M(xd, e), Sd === null && (Sd = e)) : Ed(e);
	}
	function Ed() {
		M(tf, tf.current), M(xd, xd.current);
	}
	function ef(e) {
		j(xd), Sd === e && (Sd = null), j(tf);
	}
	var tf = ce(0);
	function nf(e) {
		for (var t = e; t !== null;) {
			if (t.tag === 13) {
				var n = t.memoizedState;
				if (n !== null && ((n = n.dehydrated) === null || p4(n) || m4(n))) return t;
			} else if (t.tag === 19 && (t.memoizedProps.revealOrder === "forwards" || t.memoizedProps.revealOrder === "backwards" || t.memoizedProps.revealOrder === "unstable_legacy-backwards" || t.memoizedProps.revealOrder === "together")) {
				if (t.flags & 128) return t;
			} else if (t.child !== null) {
				t.child.return = t, t = t.child;
				continue;
			}
			if (t === e) break;
			for (; t.sibling === null;) {
				if (t.return === null || t.return === e) return null;
				t = t.return;
			}
			t.sibling.return = t.return, t = t.sibling;
		}
		return null;
	}
	var rf = 0, B = null, V = null, af = null, of = !1, sf = !1, cf = !1, lf = 0, uf = 0, df = null, ff = 0;
	function pf() {
		throw Error(i(321));
	}
	function mf(e, t) {
		if (t === null) return !1;
		for (var n = 0; n < t.length && n < e.length; n++) if (!go(e[n], t[n])) return !1;
		return !0;
	}
	function hf(e, t, n, r, i, a) {
		return rf = a, B = t, t.memoizedState = null, t.updateQueue = null, t.lanes = 0, k.H = e === null || e.memoizedState === null ? nh : rh, cf = !1, a = n(r, i), cf = !1, sf && (a = _f(t, n, r, i)), gf(e), a;
	}
	function gf(e) {
		k.H = th;
		var t = V !== null && V.next !== null;
		if (rf = 0, af = V = B = null, of = !1, uf = 0, df = null, t) throw Error(i(300));
		e === null || bh || (e = e.dependencies) !== null && yl(e) && (bh = !0);
	}
	function _f(e, t, n, r) {
		B = e;
		var a = 0;
		do {
			if (sf && (df = null), uf = 0, sf = !1, 25 <= a) throw Error(i(301));
			if (a += 1, af = V = null, e.updateQueue != null) {
				var o = e.updateQueue;
				o.lastEffect = null, o.events = null, o.stores = null, o.memoCache != null && (o.memoCache.index = 0);
			}
			k.H = ih, o = t(n, r);
		} while (sf);
		return o;
	}
	function vf() {
		var e = k.H, t = e.useState()[0];
		return t = typeof t.then == "function" ? wf(t) : t, e = e.useState()[0], (V === null ? null : V.memoizedState) !== e && (B.flags |= 1024), t;
	}
	function yf() {
		var e = lf !== 0;
		return lf = 0, e;
	}
	function bf(e, t, n) {
		t.updateQueue = e.updateQueue, t.flags &= -2053, e.lanes &= ~n;
	}
	function xf(e) {
		if (of) {
			for (e = e.memoizedState; e !== null;) {
				var t = e.queue;
				t !== null && (t.pending = null), e = e.next;
			}
			of = !1;
		}
		rf = 0, af = V = B = null, sf = !1, uf = lf = 0, df = null;
	}
	function H() {
		var e = {
			memoizedState: null,
			baseState: null,
			baseQueue: null,
			queue: null,
			next: null
		};
		return af === null ? B.memoizedState = af = e : af = af.next = e, af;
	}
	function Sf() {
		if (V === null) {
			var e = B.alternate;
			e = e === null ? null : e.memoizedState;
		} else e = V.next;
		var t = af === null ? B.memoizedState : af.next;
		if (t !== null) af = t, V = e;
		else {
			if (e === null) throw B.alternate === null ? Error(i(467)) : Error(i(310));
			V = e, e = {
				memoizedState: V.memoizedState,
				baseState: V.baseState,
				baseQueue: V.baseQueue,
				queue: V.queue,
				next: null
			}, af === null ? B.memoizedState = af = e : af = af.next = e;
		}
		return af;
	}
	function Cf() {
		return {
			lastEffect: null,
			events: null,
			stores: null,
			memoCache: null
		};
	}
	function wf(e) {
		var t = uf;
		return uf += 1, df === null && (df = []), e = yu(df, e, t), t = B, (af === null ? t.memoizedState : af.next) === null && (t = t.alternate, k.H = t === null || t.memoizedState === null ? nh : rh), e;
	}
	function Tf(e) {
		if (typeof e == "object" && e) {
			if (typeof e.then == "function") return wf(e);
			if (e.$$typeof === x) return xl(e);
		}
		throw Error(i(438, String(e)));
	}
	function Ef(e) {
		var t = null, n = B.updateQueue;
		if (n !== null && (t = n.memoCache), t == null) {
			var r = B.alternate;
			r !== null && (r = r.updateQueue) !== null && (r = r.memoCache) != null && (t = {
				data: r.data.map(function(e) {
					return e.slice();
				}),
				index: 0
			});
		}
		if (t ??= {
			data: [],
			index: 0
		}, n === null && (n = Cf(), B.updateQueue = n), n.memoCache = t, (n = t.data[t.index]) === void 0) for (n = t.data[t.index] = Array(e), r = 0; r < e; r++) n[r] = E;
		return t.index++, n;
	}
	function ep(e, t) {
		return typeof t == "function" ? t(e) : t;
	}
	function tp(e) {
		return np(Sf(), V, e);
	}
	function np(e, t, n) {
		var r = e.queue;
		if (r === null) throw Error(i(311));
		r.lastRenderedReducer = n;
		var a = e.baseQueue, o = r.pending;
		if (o !== null) {
			if (a !== null) {
				var s = a.next;
				a.next = o.next, o.next = s;
			}
			t.baseQueue = a = o, r.pending = null;
		}
		if (o = e.baseState, a === null) e.memoizedState = o;
		else {
			t = a.next;
			var c = s = null, l = null, u = t, d = !1;
			do {
				var f = u.lane & -536870913;
				if (f === u.lane ? (rf & f) === f : (Y & f) === f) {
					var p = u.revertLane;
					if (p === 0) l !== null && (l = l.next = {
						lane: 0,
						revertLane: 0,
						gesture: null,
						action: u.action,
						hasEagerState: u.hasEagerState,
						eagerState: u.eagerState,
						next: null
					}), f === au && (d = !0);
					else if ((rf & p) === p) {
						u = u.next, p === au && (d = !0);
						continue;
					} else f = {
						lane: 0,
						revertLane: u.revertLane,
						gesture: null,
						action: u.action,
						hasEagerState: u.hasEagerState,
						eagerState: u.eagerState,
						next: null
					}, l === null ? (c = l = f, s = o) : l = l.next = f, B.lanes |= p, o0 |= p;
					f = u.action, cf && n(o, f), o = u.hasEagerState ? u.eagerState : n(o, f);
				} else p = {
					lane: f,
					revertLane: u.revertLane,
					gesture: u.gesture,
					action: u.action,
					hasEagerState: u.hasEagerState,
					eagerState: u.eagerState,
					next: null
				}, l === null ? (c = l = p, s = o) : l = l.next = p, B.lanes |= f, o0 |= f;
				u = u.next;
			} while (u !== null && u !== t);
			if (l === null ? s = o : l.next = c, !go(o, e.memoizedState) && (bh = !0, d && (n = ou) !== null)) throw n;
			e.memoizedState = o, e.baseState = s, e.baseQueue = l, r.lastRenderedState = o;
		}
		return a === null && (r.lanes = 0), [e.memoizedState, r.dispatch];
	}
	function rp(e) {
		var t = Sf(), n = t.queue;
		if (n === null) throw Error(i(311));
		n.lastRenderedReducer = e;
		var r = n.dispatch, a = n.pending, o = t.memoizedState;
		if (a !== null) {
			n.pending = null;
			var s = a = a.next;
			do
				o = e(o, s.action), s = s.next;
			while (s !== a);
			go(o, t.memoizedState) || (bh = !0), t.memoizedState = o, t.baseQueue === null && (t.baseState = o), n.lastRenderedState = o;
		}
		return [o, r];
	}
	function ip(e, t, n) {
		var r = B, a = Sf(), o = R;
		if (o) {
			if (n === void 0) throw Error(i(407));
			n = n();
		} else n = t();
		var s = !go((V || a).memoizedState, n);
		if (s && (a.memoizedState = n, bh = !0), a = a.queue, tm(sp.bind(null, r, a, e), [e]), a.getSnapshot !== t || s || af !== null && af.memoizedState.tag & 1) {
			if (r.flags |= 2048, Cp(9, { destroy: void 0 }, op.bind(null, r, a, n, t), null), q === null) throw Error(i(349));
			o || rf & 127 || ap(r, t, n);
		}
		return n;
	}
	function ap(e, t, n) {
		e.flags |= 16384, e = {
			getSnapshot: t,
			value: n
		}, (t = B.updateQueue) === null ? (t = Cf(), B.updateQueue = t, t.stores = [e]) : (n = t.stores) === null ? t.stores = [e] : n.push(e);
	}
	function op(e, t, n, r) {
		t.value = n, t.getSnapshot = r, cp(t) && lp(e);
	}
	function sp(e, t, n) {
		return n(function() {
			cp(t) && lp(e);
		});
	}
	function cp(e) {
		var t = e.getSnapshot;
		e = e.value;
		try {
			var n = t();
			return !go(e, n);
		} catch {
			return !0;
		}
	}
	function lp(e) {
		var t = Cs(e, 2);
		t !== null && rv(t, e, 2);
	}
	function up(e) {
		var t = H();
		if (typeof e == "function") {
			var n = e;
			if (e = n(), cf) {
				pt(!0);
				try {
					n();
				} finally {
					pt(!1);
				}
			}
		}
		return t.memoizedState = t.baseState = e, t.queue = {
			pending: null,
			lanes: 0,
			dispatch: null,
			lastRenderedReducer: ep,
			lastRenderedState: e
		}, t;
	}
	function U(e, t, n, r) {
		return e.baseState = n, np(e, V, typeof r == "function" ? r : ep);
	}
	function dp(e, t, n, r, a) {
		if (Tm(e)) throw Error(i(485));
		if ((e = t.action) !== null) {
			var o = {
				payload: a,
				action: e,
				next: null,
				isTransition: !0,
				status: "pending",
				value: null,
				reason: null,
				listeners: [],
				then: function(e) {
					o.listeners.push(e);
				}
			};
			k.T === null ? o.isTransition = !1 : n(!0), r(o), (n = t.pending) === null ? (o.next = t.pending = o, fp(t, o)) : (o.next = n.next, t.pending = n.next = o);
		}
	}
	function fp(e, t) {
		var n = t.action, r = t.payload, i = e.state;
		if (t.isTransition) {
			var a = k.T, o = {};
			k.T = o;
			try {
				var s = n(i, r), c = k.S;
				c !== null && c(o, s), pp(e, t, s);
			} catch (n) {
				hp(e, t, n);
			} finally {
				a !== null && o.types !== null && (a.types = o.types), k.T = a;
			}
		} else try {
			a = n(i, r), pp(e, t, a);
		} catch (n) {
			hp(e, t, n);
		}
	}
	function pp(e, t, n) {
		typeof n == "object" && n && typeof n.then == "function" ? n.then(function(n) {
			mp(e, t, n);
		}, function(n) {
			return hp(e, t, n);
		}) : mp(e, t, n);
	}
	function mp(e, t, n) {
		t.status = "fulfilled", t.value = n, gp(t), e.state = n, (t = e.pending) !== null && ((n = t.next) === t ? e.pending = null : (n = n.next, t.next = n, fp(e, n)));
	}
	function hp(e, t, n) {
		var r = e.pending;
		if (e.pending = null, r !== null) {
			r = r.next;
			do
				t.status = "rejected", t.reason = n, gp(t), t = t.next;
			while (t !== r);
		}
		e.action = null;
	}
	function gp(e) {
		e = e.listeners;
		for (var t = 0; t < e.length; t++) (0, e[t])();
	}
	function _p(e, t) {
		return t;
	}
	function vp(e, t) {
		if (R) {
			var n = q.formState;
			if (n !== null) {
				e: {
					var r = B;
					if (R) {
						if (el) {
							t: {
								for (var i = el, a = nl; i.nodeType !== 8;) if (!a || (i = g4(i.nextSibling)) === null) {
									i = null;
									break t;
								}
								a = i.data, i = a === "F!" || a === "F" ? i : null;
							}
							if (i) {
								el = g4(i.nextSibling), r = i.data === "F!";
								break e;
							}
						}
						il(r);
					}
					r = !1;
				}
				r && (t = n[0]);
			}
		}
		return n = H(), n.memoizedState = n.baseState = t, r = {
			pending: null,
			lanes: 0,
			dispatch: null,
			lastRenderedReducer: _p,
			lastRenderedState: t
		}, n.queue = r, n = Sm.bind(null, B, r), r.dispatch = n, r = up(!1), a = wm.bind(null, B, !1, r.queue), r = H(), i = {
			state: t,
			dispatch: null,
			action: e,
			pending: null
		}, r.queue = i, n = dp.bind(null, B, i, a, n), i.dispatch = n, r.memoizedState = e, [
			t,
			n,
			!1
		];
	}
	function yp(e) {
		return bp(Sf(), V, e);
	}
	function bp(e, t, n) {
		if (t = np(e, t, _p)[0], e = tp(ep)[0], typeof t == "object" && t && typeof t.then == "function") try {
			var r = wf(t);
		} catch (e) {
			throw e === mu ? gu : e;
		}
		else r = t;
		t = Sf();
		var i = t.queue, a = i.dispatch;
		return n !== t.memoizedState && (B.flags |= 2048, Cp(9, { destroy: void 0 }, xp.bind(null, i, n), null)), [
			r,
			a,
			e
		];
	}
	function xp(e, t) {
		e.action = t;
	}
	function Sp(e) {
		var t = Sf(), n = V;
		if (n !== null) return bp(t, n, e);
		Sf(), t = t.memoizedState, n = Sf();
		var r = n.queue.dispatch;
		return n.memoizedState = e, [
			t,
			r,
			!1
		];
	}
	function Cp(e, t, n, r) {
		return e = {
			tag: e,
			create: n,
			deps: r,
			inst: t,
			next: null
		}, (t = B.updateQueue) === null && (t = Cf(), B.updateQueue = t), (n = t.lastEffect) === null ? t.lastEffect = e.next = e : (r = n.next, n.next = e, e.next = r, t.lastEffect = e), e;
	}
	function wp() {
		return Sf().memoizedState;
	}
	function Tp(e, t, n, r) {
		var i = H();
		B.flags |= e, i.memoizedState = Cp(1 | t, { destroy: void 0 }, n, r === void 0 ? null : r);
	}
	function Ep(e, t, n, r) {
		var i = Sf();
		r = r === void 0 ? null : r;
		var a = i.memoizedState.inst;
		V !== null && r !== null && mf(r, V.memoizedState.deps) ? i.memoizedState = Cp(t, a, n, r) : (B.flags |= e, i.memoizedState = Cp(1 | t, a, n, r));
	}
	function em(e, t) {
		Tp(8390656, 8, e, t);
	}
	function tm(e, t) {
		Ep(2048, 8, e, t);
	}
	function nm(e) {
		var t = Sf().memoizedState;
		return function(e) {
			B.flags |= 4;
			var t = B.updateQueue;
			if (t === null) t = Cf(), B.updateQueue = t, t.events = [e];
			else {
				var n = t.events;
				n === null ? t.events = [e] : n.push(e);
			}
		}({
			ref: t,
			nextImpl: e
		}), function() {
			if (K & 2) throw Error(i(440));
			return t.impl.apply(void 0, arguments);
		};
	}
	function rm(e, t) {
		return Ep(4, 2, e, t);
	}
	function im(e, t) {
		return Ep(4, 4, e, t);
	}
	function am(e, t) {
		if (typeof t == "function") {
			e = e();
			var n = t(e);
			return function() {
				typeof n == "function" ? n() : t(null);
			};
		}
		if (t != null) return e = e(), t.current = e, function() {
			t.current = null;
		};
	}
	function om(e, t, n) {
		n = n == null ? null : n.concat([e]), Ep(4, 4, am.bind(null, t, e), n);
	}
	function sm() {}
	function cm(e, t) {
		var n = Sf();
		t = t === void 0 ? null : t;
		var r = n.memoizedState;
		return t !== null && mf(t, r[1]) ? r[0] : (n.memoizedState = [e, t], e);
	}
	function lm(e, t) {
		var n = Sf();
		t = t === void 0 ? null : t;
		var r = n.memoizedState;
		if (t !== null && mf(t, r[1])) return r[0];
		if (r = e(), cf) {
			pt(!0);
			try {
				e();
			} finally {
				pt(!1);
			}
		}
		return n.memoizedState = [r, t], r;
	}
	function um(e, t, n) {
		return n === void 0 || rf & 0x40000000 && !(Y & 261930) ? e.memoizedState = t : (e.memoizedState = n, e = nv(), B.lanes |= e, o0 |= e, n);
	}
	function dm(e, t, n, r) {
		return go(n, t) ? n : gd.current === null ? !(rf & 42) || rf & 0x40000000 && !(Y & 261930) ? (bh = !0, e.memoizedState = n) : (e = nv(), B.lanes |= e, o0 |= e, t) : (e = um(e, n, r), go(e, t) || (bh = !0), e);
	}
	function fm(e, t, n, r, i) {
		var a = A.p;
		A.p = a !== 0 && 8 > a ? a : 8;
		var o = k.T, s = {};
		k.T = s, wm(e, !1, t, n);
		try {
			var c = i(), l = k.S;
			l !== null && l(s, c), typeof c == "object" && c && typeof c.then == "function" ? Cm(e, t, cu(c, r), tv(e)) : Cm(e, t, r, tv(e));
		} catch (n) {
			Cm(e, t, {
				then: function() {},
				status: "rejected",
				reason: n
			}, tv());
		} finally {
			A.p = a, o !== null && s.types !== null && (o.types = s.types), k.T = o;
		}
	}
	function pm() {}
	function mm(e, t, n, r) {
		if (e.tag !== 5) throw Error(i(476));
		fm(e, hm(e).queue, t, ae, n === null ? pm : function() {
			return gm(e), n(r);
		});
	}
	function hm(e) {
		var t = e.memoizedState;
		if (t !== null) return t;
		t = {
			memoizedState: ae,
			baseState: ae,
			baseQueue: null,
			queue: {
				pending: null,
				lanes: 0,
				dispatch: null,
				lastRenderedReducer: ep,
				lastRenderedState: ae
			},
			next: null
		};
		var n = {};
		return t.next = {
			memoizedState: n,
			baseState: n,
			baseQueue: null,
			queue: {
				pending: null,
				lanes: 0,
				dispatch: null,
				lastRenderedReducer: ep,
				lastRenderedState: n
			},
			next: null
		}, e.memoizedState = t, (e = e.alternate) !== null && (e.memoizedState = t), t;
	}
	function gm(e) {
		var t = hm(e);
		t.next === null && (t = e.alternate.memoizedState), Cm(e, t.next.queue, {}, tv());
	}
	function _m() {
		return xl(S3);
	}
	function vm() {
		return Sf().memoizedState;
	}
	function ym() {
		return Sf().memoizedState;
	}
	function bm(e) {
		for (var t = e.return; t !== null;) {
			switch (t.tag) {
				case 24:
				case 3:
					var n = tv();
					e = sd(n);
					var r = cd(t, e, n);
					r !== null && (rv(r, t, n), ld(r, t, n)), t = { cache: tu() }, e.payload = t;
					return;
			}
			t = t.return;
		}
	}
	function xm(e, t, n) {
		var r = tv();
		n = {
			lane: r,
			revertLane: 0,
			gesture: null,
			action: n,
			hasEagerState: !1,
			eagerState: null,
			next: null
		}, Tm(e) ? Em(t, n) : (n = Ss(e, t, n, r)) !== null && (rv(n, e, r), eh(n, t, r));
	}
	function Sm(e, t, n) {
		Cm(e, t, n, tv());
	}
	function Cm(e, t, n, r) {
		var i = {
			lane: r,
			revertLane: 0,
			gesture: null,
			action: n,
			hasEagerState: !1,
			eagerState: null,
			next: null
		};
		if (Tm(e)) Em(t, i);
		else {
			var a = e.alternate;
			if (e.lanes === 0 && (a === null || a.lanes === 0) && (a = t.lastRenderedReducer) !== null) try {
				var o = t.lastRenderedState, s = a(o, n);
				if (i.hasEagerState = !0, i.eagerState = s, go(s, o)) return xs(e, t, i, 0), q === null && bs(), !1;
			} catch {}
			if ((n = Ss(e, t, i, r)) !== null) return rv(n, e, r), eh(n, t, r), !0;
		}
		return !1;
	}
	function wm(e, t, n, r) {
		if (r = {
			lane: 2,
			revertLane: Cy(),
			gesture: null,
			action: r,
			hasEagerState: !1,
			eagerState: null,
			next: null
		}, Tm(e)) {
			if (t) throw Error(i(479));
		} else (t = Ss(e, n, r, 2)) !== null && rv(t, e, 2);
	}
	function Tm(e) {
		var t = e.alternate;
		return e === B || t !== null && t === B;
	}
	function Em(e, t) {
		sf = of = !0;
		var n = e.pending;
		n === null ? t.next = t : (t.next = n.next, n.next = t), e.pending = t;
	}
	function eh(e, t, n) {
		if (n & 4194048) {
			var r = t.lanes;
			r &= e.pendingLanes, n |= r, t.lanes = n, tn(e, n);
		}
	}
	var th = {
		readContext: xl,
		use: Tf,
		useCallback: pf,
		useContext: pf,
		useEffect: pf,
		useImperativeHandle: pf,
		useLayoutEffect: pf,
		useInsertionEffect: pf,
		useMemo: pf,
		useReducer: pf,
		useRef: pf,
		useState: pf,
		useDebugValue: pf,
		useDeferredValue: pf,
		useTransition: pf,
		useSyncExternalStore: pf,
		useId: pf,
		useHostTransitionStatus: pf,
		useFormState: pf,
		useActionState: pf,
		useOptimistic: pf,
		useMemoCache: pf,
		useCacheRefresh: pf
	};
	th.useEffectEvent = pf;
	var nh = {
		readContext: xl,
		use: Tf,
		useCallback: function(e, t) {
			return H().memoizedState = [e, t === void 0 ? null : t], e;
		},
		useContext: xl,
		useEffect: em,
		useImperativeHandle: function(e, t, n) {
			n = n == null ? null : n.concat([e]), Tp(4194308, 4, am.bind(null, t, e), n);
		},
		useLayoutEffect: function(e, t) {
			return Tp(4194308, 4, e, t);
		},
		useInsertionEffect: function(e, t) {
			Tp(4, 2, e, t);
		},
		useMemo: function(e, t) {
			var n = H();
			t = t === void 0 ? null : t;
			var r = e();
			if (cf) {
				pt(!0);
				try {
					e();
				} finally {
					pt(!1);
				}
			}
			return n.memoizedState = [r, t], r;
		},
		useReducer: function(e, t, n) {
			var r = H();
			if (n !== void 0) {
				var i = n(t);
				if (cf) {
					pt(!0);
					try {
						n(t);
					} finally {
						pt(!1);
					}
				}
			} else i = t;
			return r.memoizedState = r.baseState = i, e = {
				pending: null,
				lanes: 0,
				dispatch: null,
				lastRenderedReducer: e,
				lastRenderedState: i
			}, r.queue = e, e = e.dispatch = xm.bind(null, B, e), [r.memoizedState, e];
		},
		useRef: function(e) {
			var t = H();
			return e = { current: e }, t.memoizedState = e;
		},
		useState: function(e) {
			e = up(e);
			var t = e.queue, n = Sm.bind(null, B, t);
			return t.dispatch = n, [e.memoizedState, n];
		},
		useDebugValue: sm,
		useDeferredValue: function(e, t) {
			return um(H(), e, t);
		},
		useTransition: function() {
			var e = up(!1);
			return e = fm.bind(null, B, e.queue, !0, !1), H().memoizedState = e, [!1, e];
		},
		useSyncExternalStore: function(e, t, n) {
			var r = B, a = H();
			if (R) {
				if (n === void 0) throw Error(i(407));
				n = n();
			} else {
				if (n = t(), q === null) throw Error(i(349));
				Y & 127 || ap(r, t, n);
			}
			a.memoizedState = n;
			var o = {
				value: n,
				getSnapshot: t
			};
			return a.queue = o, em(sp.bind(null, r, o, e), [e]), r.flags |= 2048, Cp(9, { destroy: void 0 }, op.bind(null, r, o, n, t), null), n;
		},
		useId: function() {
			var e = H(), t = q.identifierPrefix;
			if (R) {
				var n = bc, r = yc;
				n = (r & ~(1 << 32 - mt(r) - 1)).toString(32) + n, t = "_" + t + "R_" + n, n = lf++, 0 < n && (t += "H" + n.toString(32)), t += "_";
			} else n = ff++, t = "_" + t + "r_" + n.toString(32) + "_";
			return e.memoizedState = t;
		},
		useHostTransitionStatus: _m,
		useFormState: vp,
		useActionState: vp,
		useOptimistic: function(e) {
			var t = H();
			t.memoizedState = t.baseState = e;
			var n = {
				pending: null,
				lanes: 0,
				dispatch: null,
				lastRenderedReducer: null,
				lastRenderedState: null
			};
			return t.queue = n, t = wm.bind(null, B, !0, n), n.dispatch = t, [e, t];
		},
		useMemoCache: Ef,
		useCacheRefresh: function() {
			return H().memoizedState = bm.bind(null, B);
		},
		useEffectEvent: function(e) {
			var t = H(), n = { impl: e };
			return t.memoizedState = n, function() {
				if (K & 2) throw Error(i(440));
				return n.impl.apply(void 0, arguments);
			};
		}
	}, rh = {
		readContext: xl,
		use: Tf,
		useCallback: cm,
		useContext: xl,
		useEffect: tm,
		useImperativeHandle: om,
		useInsertionEffect: rm,
		useLayoutEffect: im,
		useMemo: lm,
		useReducer: tp,
		useRef: wp,
		useState: function() {
			return tp(ep);
		},
		useDebugValue: sm,
		useDeferredValue: function(e, t) {
			return dm(Sf(), V.memoizedState, e, t);
		},
		useTransition: function() {
			var e = tp(ep)[0], t = Sf().memoizedState;
			return [typeof e == "boolean" ? e : wf(e), t];
		},
		useSyncExternalStore: ip,
		useId: vm,
		useHostTransitionStatus: _m,
		useFormState: yp,
		useActionState: yp,
		useOptimistic: function(e, t) {
			return U(Sf(), V, e, t);
		},
		useMemoCache: Ef,
		useCacheRefresh: ym
	};
	rh.useEffectEvent = nm;
	var ih = {
		readContext: xl,
		use: Tf,
		useCallback: cm,
		useContext: xl,
		useEffect: tm,
		useImperativeHandle: om,
		useInsertionEffect: rm,
		useLayoutEffect: im,
		useMemo: lm,
		useReducer: rp,
		useRef: wp,
		useState: function() {
			return rp(ep);
		},
		useDebugValue: sm,
		useDeferredValue: function(e, t) {
			var n = Sf();
			return V === null ? um(n, e, t) : dm(n, V.memoizedState, e, t);
		},
		useTransition: function() {
			var e = rp(ep)[0], t = Sf().memoizedState;
			return [typeof e == "boolean" ? e : wf(e), t];
		},
		useSyncExternalStore: ip,
		useId: vm,
		useHostTransitionStatus: _m,
		useFormState: Sp,
		useActionState: Sp,
		useOptimistic: function(e, t) {
			var n = Sf();
			return V === null ? (n.baseState = e, [e, n.queue.dispatch]) : U(n, V, e, t);
		},
		useMemoCache: Ef,
		useCacheRefresh: ym
	};
	ih.useEffectEvent = nm;
	function ah(e, t, n, r) {
		t = e.memoizedState, n = n(r, t), n = n == null ? t : f({}, t, n), e.memoizedState = n, e.lanes === 0 && (e.updateQueue.baseState = n);
	}
	var oh = {
		enqueueSetState: function(e, t, n) {
			e = e._reactInternals;
			var r = tv(), i = sd(r);
			i.payload = t, n != null && (i.callback = n), (t = cd(e, i, r)) !== null && (rv(t, e, r), ld(t, e, r));
		},
		enqueueReplaceState: function(e, t, n) {
			e = e._reactInternals;
			var r = tv(), i = sd(r);
			i.tag = 1, i.payload = t, n != null && (i.callback = n), (t = cd(e, i, r)) !== null && (rv(t, e, r), ld(t, e, r));
		},
		enqueueForceUpdate: function(e, t) {
			e = e._reactInternals;
			var n = tv(), r = sd(n);
			r.tag = 2, t != null && (r.callback = t), (t = cd(e, r, n)) !== null && (rv(t, e, n), ld(t, e, n));
		}
	};
	function sh(e, t, n, r, i, a, o) {
		return typeof (e = e.stateNode).shouldComponentUpdate == "function" ? e.shouldComponentUpdate(r, a, o) : t.prototype && t.prototype.isPureReactComponent ? !_o(n, r) || !_o(i, a) : !0;
	}
	function ch(e, t, n, r) {
		e = t.state, typeof t.componentWillReceiveProps == "function" && t.componentWillReceiveProps(n, r), typeof t.UNSAFE_componentWillReceiveProps == "function" && t.UNSAFE_componentWillReceiveProps(n, r), t.state !== e && oh.enqueueReplaceState(t, t.state, null);
	}
	function lh(e, t) {
		var n = t;
		if ("ref" in t) for (var r in n = {}, t) r !== "ref" && (n[r] = t[r]);
		if (e = e.defaultProps) for (var i in n === t && (n = f({}, n)), e) n[i] === void 0 && (n[i] = e[i]);
		return n;
	}
	function uh(e) {
		gs(e);
	}
	function dh(e) {
		console.error(e);
	}
	function fh(e) {
		gs(e);
	}
	function ph(e, t) {
		try {
			(0, e.onUncaughtError)(t.value, { componentStack: t.stack });
		} catch (e) {
			setTimeout(function() {
				throw e;
			});
		}
	}
	function mh(e, t, n) {
		try {
			(0, e.onCaughtError)(n.value, {
				componentStack: n.stack,
				errorBoundary: t.tag === 1 ? t.stateNode : null
			});
		} catch (e) {
			setTimeout(function() {
				throw e;
			});
		}
	}
	function hh(e, t, n) {
		return n = sd(n), n.tag = 3, n.payload = { element: null }, n.callback = function() {
			ph(e, t);
		}, n;
	}
	function gh(e) {
		return e = sd(e), e.tag = 3, e;
	}
	function _h(e, t, n, r) {
		var i = n.type.getDerivedStateFromError;
		if (typeof i == "function") {
			var a = r.value;
			e.payload = function() {
				return i(a);
			}, e.callback = function() {
				mh(t, n, r);
			};
		}
		var o = n.stateNode;
		o !== null && typeof o.componentDidCatch == "function" && (e.callback = function() {
			mh(t, n, r), typeof i != "function" && (v0 === null ? v0 = /* @__PURE__ */ new Set([this]) : v0.add(this));
			var e = r.stack;
			this.componentDidCatch(r.value, { componentStack: e === null ? "" : e });
		});
	}
	function vh(e, t, n, r, a) {
		if (n.flags |= 32768, typeof r == "object" && r && typeof r.then == "function") {
			if ((t = n.alternate) !== null && vl(t, n, a, !0), (n = xd.current) !== null) {
				switch (n.tag) {
					case 31:
					case 13: return Sd === null ? hv() : n.alternate === null && a0 === 0 && (a0 = 3), n.flags &= -257, n.flags |= 65536, n.lanes = a, r === _u ? n.flags |= 16384 : ((t = n.updateQueue) === null ? n.updateQueue = /* @__PURE__ */ new Set([r]) : t.add(r), ay(e, r, a)), !1;
					case 22: return n.flags |= 65536, r === _u ? n.flags |= 16384 : ((t = n.updateQueue) === null ? (t = {
						transitions: null,
						markerInstances: null,
						retryQueue: /* @__PURE__ */ new Set([r])
					}, n.updateQueue = t) : (n = t.retryQueue) === null ? t.retryQueue = /* @__PURE__ */ new Set([r]) : n.add(r), ay(e, r, a)), !1;
				}
				throw Error(i(435, n.tag));
			}
			return ay(e, r, a), hv(), !1;
		}
		if (R) return (t = xd.current) === null ? (r !== rl && (t = Error(i(423), { cause: r }), ul(dc(t, n))), e = e.current.alternate, e.flags |= 65536, a &= -a, e.lanes |= a, r = dc(r, n), a = hh(e.stateNode, r, a), ud(e, a), a0 !== 4 && (a0 = 2)) : (!(t.flags & 65536) && (t.flags |= 256), t.flags |= 65536, t.lanes = a, r !== rl && (e = Error(i(422), { cause: r }), ul(dc(e, n)))), !1;
		var o = Error(i(520), { cause: r });
		if (o = dc(o, n), d0 === null ? d0 = [o] : d0.push(o), a0 !== 4 && (a0 = 2), t === null) return !0;
		r = dc(r, n), n = t;
		do {
			switch (n.tag) {
				case 3: return n.flags |= 65536, e = a & -a, n.lanes |= e, e = hh(n.stateNode, r, e), ud(n, e), !1;
				case 1: if (t = n.type, o = n.stateNode, !(n.flags & 128) && (typeof t.getDerivedStateFromError == "function" || o !== null && typeof o.componentDidCatch == "function" && (v0 === null || !v0.has(o)))) return n.flags |= 65536, a &= -a, n.lanes |= a, a = gh(a), _h(a, e, n, r), ud(n, a), !1;
			}
			n = n.return;
		} while (n !== null);
		return !1;
	}
	var yh = Error(i(461)), bh = !1;
	function W(e, t, n, r) {
		t.child = e === null ? rd(t, null, n, r) : nd(t, e.child, n, r);
	}
	function xh(e, t, n, r, i) {
		n = n.render;
		var a = t.ref;
		if ("ref" in r) {
			var o = {};
			for (var s in r) s !== "ref" && (o[s] = r[s]);
		} else o = r;
		return bl(t), r = hf(e, t, n, o, a, i), s = yf(), e !== null && !bh ? (bf(e, t, i), vg(e, t, i)) : (R && s && Cc(t), t.flags |= 1, W(e, t, r, i), t.child);
	}
	function Sh(e, t, n, r, i) {
		if (e === null) {
			var a = n.type;
			return typeof a == "function" && !nc(a) && a.defaultProps === void 0 && n.compare === null ? (t.tag = 15, t.type = a, Ch(e, t, a, r, i)) : (e = ac(n.type, null, r, t, t.mode, i), e.ref = t.ref, e.return = t, t.child = e);
		}
		if (a = e.child, !yg(e, i)) {
			var o = a.memoizedProps;
			if (n = n.compare, n = n === null ? _o : n, n(o, r) && e.ref === t.ref) return vg(e, t, i);
		}
		return t.flags |= 1, e = rc(a, r), e.ref = t.ref, e.return = t, t.child = e;
	}
	function Ch(e, t, n, r, i) {
		if (e !== null) {
			var a = e.memoizedProps;
			if (_o(a, r) && e.ref === t.ref) {
				if (bh = !1, t.pendingProps = r = a, yg(e, i)) e.flags & 131072 && (bh = !0);
				else return t.lanes = e.lanes, vg(e, t, i);
			}
		}
		return ig(e, t, n, r, i);
	}
	function wh(e, t, n, r) {
		var i = r.children, a = e === null ? null : e.memoizedState;
		if (e === null && t.stateNode === null && (t.stateNode = {
			_visibility: 1,
			_pendingMarkers: null,
			_retryCache: null,
			_transitions: null
		}), r.mode === "hidden") {
			if (t.flags & 128) {
				if (a = a === null ? n : a.baseLanes | n, e !== null) {
					for (r = t.child = e.child, i = 0; r !== null;) i = i | r.lanes | r.childLanes, r = r.sibling;
					r = i & ~a;
				} else r = 0, t.child = null;
				return Eh(e, t, a, n, r);
			}
			if (n & 536870912) t.memoizedState = {
				baseLanes: 0,
				cachePool: null
			}, e !== null && fu(t, a === null ? null : a.cachePool), a === null ? yd() : vd(t, a), Td(t);
			else return r = t.lanes = 536870912, Eh(e, t, a === null ? n : a.baseLanes | n, n, r);
		} else a === null ? (e !== null && fu(t, null), yd(), Ed(t)) : (fu(t, a.cachePool), vd(t, a), Ed(t), t.memoizedState = null);
		return W(e, t, i, n), t.child;
	}
	function Th(e, t) {
		return e !== null && e.tag === 22 || t.stateNode !== null || (t.stateNode = {
			_visibility: 1,
			_pendingMarkers: null,
			_retryCache: null,
			_transitions: null
		}), t.sibling;
	}
	function Eh(e, t, n, r, i) {
		var a = du();
		return a = a === null ? null : {
			parent: eu._currentValue,
			pool: a
		}, t.memoizedState = {
			baseLanes: n,
			cachePool: a
		}, e !== null && fu(t, null), yd(), Td(t), e !== null && vl(e, t, r, !0), t.childLanes = i, null;
	}
	function eg(e, t) {
		return t = pg({
			mode: t.mode,
			children: t.children
		}, e.mode), t.ref = e.ref, e.child = t, t.return = e, t;
	}
	function tg(e, t, n) {
		return nd(t, e.child, null, n), e = eg(t, t.pendingProps), e.flags |= 2, ef(t), t.memoizedState = null, e;
	}
	function ng(e, t, n) {
		var r = t.pendingProps, a = !!(t.flags & 128);
		if (t.flags &= -129, e === null) {
			if (R) {
				if (r.mode === "hidden") return e = eg(t, r), t.lanes = 536870912, Th(null, e);
				if (wd(t), (e = el) ? (e = f4(e, nl), (e = e !== null && e.data === "&" ? e : null) !== null && (t.memoizedState = {
					dehydrated: e,
					treeContext: vc === null ? null : {
						id: yc,
						overflow: bc
					},
					retryLane: 536870912,
					hydrationErrors: null
				}, n = cc(e), n.return = t, t.child = n, Ec = t, el = null)) : e = null, e === null) throw il(t);
				return t.lanes = 536870912, null;
			}
			return eg(t, r);
		}
		var o = e.memoizedState;
		if (o !== null) {
			var s = o.dehydrated;
			if (wd(t), a) {
				if (t.flags & 256) t.flags &= -257, t = tg(e, t, n);
				else if (t.memoizedState !== null) t.child = e.child, t.flags |= 128, t = null;
				else throw Error(i(558));
			} else if (bh || vl(e, t, n, !1), a = (n & e.childLanes) !== 0, bh || a) {
				if ((r = q) !== null && (s = nn(r, n)) !== 0 && s !== o.retryLane) throw o.retryLane = s, Cs(e, s), rv(r, e, s), yh;
				hv(), t = tg(e, t, n);
			} else e = o.treeContext, el = g4(s.nextSibling), Ec = t, R = !0, tl = null, nl = !1, e !== null && Tc(t, e), t = eg(t, r), t.flags |= 4096;
			return t;
		}
		return e = rc(e.child, {
			mode: r.mode,
			children: r.children
		}), e.ref = t.ref, t.child = e, e.return = t, e;
	}
	function rg(e, t) {
		var n = t.ref;
		if (n === null) e !== null && e.ref !== null && (t.flags |= 4194816);
		else {
			if (typeof n != "function" && typeof n != "object") throw Error(i(284));
			(e === null || e.ref !== n) && (t.flags |= 4194816);
		}
	}
	function ig(e, t, n, r, i) {
		return bl(t), n = hf(e, t, n, r, void 0, i), r = yf(), e !== null && !bh ? (bf(e, t, i), vg(e, t, i)) : (R && r && Cc(t), t.flags |= 1, W(e, t, n, i), t.child);
	}
	function ag(e, t, n, r, i, a) {
		return bl(t), t.updateQueue = null, n = _f(t, r, n, i), gf(e), r = yf(), e !== null && !bh ? (bf(e, t, a), vg(e, t, a)) : (R && r && Cc(t), t.flags |= 1, W(e, t, n, a), t.child);
	}
	function og(e, t, n, r, i) {
		if (bl(t), t.stateNode === null) {
			var a = Es, o = n.contextType;
			typeof o == "object" && o && (a = xl(o)), a = new n(r, a), t.memoizedState = a.state !== null && a.state !== void 0 ? a.state : null, a.updater = oh, t.stateNode = a, a._reactInternals = t, a = t.stateNode, a.props = r, a.state = t.memoizedState, a.refs = {}, ad(t), o = n.contextType, a.context = typeof o == "object" && o ? xl(o) : Es, a.state = t.memoizedState, typeof (o = n.getDerivedStateFromProps) == "function" && (ah(t, n, o, r), a.state = t.memoizedState), typeof n.getDerivedStateFromProps == "function" || typeof a.getSnapshotBeforeUpdate == "function" || typeof a.UNSAFE_componentWillMount != "function" && typeof a.componentWillMount != "function" || (o = a.state, typeof a.componentWillMount == "function" && a.componentWillMount(), typeof a.UNSAFE_componentWillMount == "function" && a.UNSAFE_componentWillMount(), o !== a.state && oh.enqueueReplaceState(a, a.state, null), pd(t, r, a, i), fd(), a.state = t.memoizedState), typeof a.componentDidMount == "function" && (t.flags |= 4194308), r = !0;
		} else if (e === null) {
			a = t.stateNode;
			var s = t.memoizedProps, c = lh(n, s);
			a.props = c;
			var l = a.context, u = n.contextType;
			o = Es, typeof u == "object" && u && (o = xl(u));
			var d = n.getDerivedStateFromProps;
			u = typeof d == "function" || typeof a.getSnapshotBeforeUpdate == "function", s = t.pendingProps !== s, u || typeof a.UNSAFE_componentWillReceiveProps != "function" && typeof a.componentWillReceiveProps != "function" || (s || l !== o) && ch(t, a, r, o), id = !1;
			var f = t.memoizedState;
			a.state = f, pd(t, r, a, i), fd(), l = t.memoizedState, s || f !== l || id ? (typeof d == "function" && (ah(t, n, d, r), l = t.memoizedState), (c = id || sh(t, n, c, r, f, l, o)) ? (u || typeof a.UNSAFE_componentWillMount != "function" && typeof a.componentWillMount != "function" || (typeof a.componentWillMount == "function" && a.componentWillMount(), typeof a.UNSAFE_componentWillMount == "function" && a.UNSAFE_componentWillMount()), typeof a.componentDidMount == "function" && (t.flags |= 4194308)) : (typeof a.componentDidMount == "function" && (t.flags |= 4194308), t.memoizedProps = r, t.memoizedState = l), a.props = r, a.state = l, a.context = o, r = c) : (typeof a.componentDidMount == "function" && (t.flags |= 4194308), r = !1);
		} else {
			a = t.stateNode, od(e, t), o = t.memoizedProps, u = lh(n, o), a.props = u, d = t.pendingProps, f = a.context, l = n.contextType, c = Es, typeof l == "object" && l && (c = xl(l)), s = n.getDerivedStateFromProps, (l = typeof s == "function" || typeof a.getSnapshotBeforeUpdate == "function") || typeof a.UNSAFE_componentWillReceiveProps != "function" && typeof a.componentWillReceiveProps != "function" || (o !== d || f !== c) && ch(t, a, r, c), id = !1, f = t.memoizedState, a.state = f, pd(t, r, a, i), fd();
			var p = t.memoizedState;
			o !== d || f !== p || id || e !== null && e.dependencies !== null && yl(e.dependencies) ? (typeof s == "function" && (ah(t, n, s, r), p = t.memoizedState), (u = id || sh(t, n, u, r, f, p, c) || e !== null && e.dependencies !== null && yl(e.dependencies)) ? (l || typeof a.UNSAFE_componentWillUpdate != "function" && typeof a.componentWillUpdate != "function" || (typeof a.componentWillUpdate == "function" && a.componentWillUpdate(r, p, c), typeof a.UNSAFE_componentWillUpdate == "function" && a.UNSAFE_componentWillUpdate(r, p, c)), typeof a.componentDidUpdate == "function" && (t.flags |= 4), typeof a.getSnapshotBeforeUpdate == "function" && (t.flags |= 1024)) : (typeof a.componentDidUpdate != "function" || o === e.memoizedProps && f === e.memoizedState || (t.flags |= 4), typeof a.getSnapshotBeforeUpdate != "function" || o === e.memoizedProps && f === e.memoizedState || (t.flags |= 1024), t.memoizedProps = r, t.memoizedState = p), a.props = r, a.state = p, a.context = c, r = u) : (typeof a.componentDidUpdate != "function" || o === e.memoizedProps && f === e.memoizedState || (t.flags |= 4), typeof a.getSnapshotBeforeUpdate != "function" || o === e.memoizedProps && f === e.memoizedState || (t.flags |= 1024), r = !1);
		}
		return a = r, rg(e, t), r = !!(t.flags & 128), a || r ? (a = t.stateNode, n = r && typeof n.getDerivedStateFromError != "function" ? null : a.render(), t.flags |= 1, e !== null && r ? (t.child = nd(t, e.child, null, i), t.child = nd(t, null, n, i)) : W(e, t, n, i), t.memoizedState = a.state, e = t.child) : e = vg(e, t, i), e;
	}
	function sg(e, t, n, r) {
		return cl(), t.flags |= 256, W(e, t, n, r), t.child;
	}
	var cg = {
		dehydrated: null,
		treeContext: null,
		retryLane: 0,
		hydrationErrors: null
	};
	function lg(e) {
		return {
			baseLanes: e,
			cachePool: pu()
		};
	}
	function ug(e, t, n) {
		return e = e === null ? 0 : e.childLanes & ~n, t && (e |= l0), e;
	}
	function dg(e, t, n) {
		var r = t.pendingProps, a = !1, o = !!(t.flags & 128), s;
		if ((s = o) || (s = e !== null && e.memoizedState === null ? !1 : !!(tf.current & 2)), s && (a = !0, t.flags &= -129), s = !!(t.flags & 32), t.flags &= -33, e === null) {
			if (R) {
				if (a ? Cd(t) : Ed(t), (e = el) ? (e = f4(e, nl), (e = e !== null && e.data !== "&" ? e : null) !== null && (t.memoizedState = {
					dehydrated: e,
					treeContext: vc === null ? null : {
						id: yc,
						overflow: bc
					},
					retryLane: 536870912,
					hydrationErrors: null
				}, n = cc(e), n.return = t, t.child = n, Ec = t, el = null)) : e = null, e === null) throw il(t);
				return m4(e) ? t.lanes = 32 : t.lanes = 536870912, null;
			}
			var c = r.children;
			return r = r.fallback, a ? (Ed(t), a = t.mode, c = pg({
				mode: "hidden",
				children: c
			}, a), r = oc(r, a, n, null), c.return = t, r.return = t, c.sibling = r, t.child = c, r = t.child, r.memoizedState = lg(n), r.childLanes = ug(e, s, n), t.memoizedState = cg, Th(null, r)) : (Cd(t), fg(t, c));
		}
		var l = e.memoizedState;
		if (l !== null && (c = l.dehydrated) !== null) {
			if (o) t.flags & 256 ? (Cd(t), t.flags &= -257, t = mg(e, t, n)) : t.memoizedState === null ? (Ed(t), c = r.fallback, a = t.mode, r = pg({
				mode: "visible",
				children: r.children
			}, a), c = oc(c, a, n, null), c.flags |= 2, r.return = t, c.return = t, r.sibling = c, t.child = r, nd(t, e.child, null, n), r = t.child, r.memoizedState = lg(n), r.childLanes = ug(e, s, n), t.memoizedState = cg, t = Th(null, r)) : (Ed(t), t.child = e.child, t.flags |= 128, t = null);
			else if (Cd(t), m4(c)) {
				if (s = c.nextSibling && c.nextSibling.dataset) var u = s.dgst;
				s = u, r = Error(i(419)), r.stack = "", r.digest = s, ul({
					value: r,
					source: null,
					stack: null
				}), t = mg(e, t, n);
			} else if (bh || vl(e, t, n, !1), s = (n & e.childLanes) !== 0, bh || s) {
				if ((s = q) !== null && (r = nn(s, n)) !== 0 && r !== l.retryLane) throw l.retryLane = r, Cs(e, r), rv(s, e, r), yh;
				p4(c) || hv(), t = mg(e, t, n);
			} else p4(c) ? (t.flags |= 192, t.child = e.child, t = null) : (e = l.treeContext, el = g4(c.nextSibling), Ec = t, R = !0, tl = null, nl = !1, e !== null && Tc(t, e), t = fg(t, r.children), t.flags |= 4096);
			return t;
		}
		return a ? (Ed(t), c = r.fallback, a = t.mode, l = e.child, u = l.sibling, r = rc(l, {
			mode: "hidden",
			children: r.children
		}), r.subtreeFlags = l.subtreeFlags & 65011712, u === null ? (c = oc(c, a, n, null), c.flags |= 2) : c = rc(u, c), c.return = t, r.return = t, r.sibling = c, t.child = r, Th(null, r), r = t.child, (c = e.child.memoizedState) === null ? c = lg(n) : ((a = c.cachePool) === null ? a = pu() : (l = eu._currentValue, a = a.parent === l ? a : {
			parent: l,
			pool: l
		}), c = {
			baseLanes: c.baseLanes | n,
			cachePool: a
		}), r.memoizedState = c, r.childLanes = ug(e, s, n), t.memoizedState = cg, Th(e.child, r)) : (Cd(t), n = e.child, e = n.sibling, n = rc(n, {
			mode: "visible",
			children: r.children
		}), n.return = t, n.sibling = null, e !== null && ((s = t.deletions) === null ? (t.deletions = [e], t.flags |= 16) : s.push(e)), t.child = n, t.memoizedState = null, n);
	}
	function fg(e, t) {
		return t = pg({
			mode: "visible",
			children: t
		}, e.mode), t.return = e, e.child = t;
	}
	function pg(e, t) {
		return e = tc(22, e, null, t), e.lanes = 0, e;
	}
	function mg(e, t, n) {
		return nd(t, e.child, null, n), e = fg(t, t.pendingProps.children), e.flags |= 2, t.memoizedState = null, e;
	}
	function hg(e, t, n) {
		e.lanes |= t;
		var r = e.alternate;
		r !== null && (r.lanes |= t), gl(e.return, t, n);
	}
	function gg(e, t, n, r, i, a) {
		var o = e.memoizedState;
		o === null ? e.memoizedState = {
			isBackwards: t,
			rendering: null,
			renderingStartTime: 0,
			last: r,
			tail: n,
			tailMode: i,
			treeForkCount: a
		} : (o.isBackwards = t, o.rendering = null, o.renderingStartTime = 0, o.last = r, o.tail = n, o.tailMode = i, o.treeForkCount = a);
	}
	function _g(e, t, n) {
		var r = t.pendingProps, i = r.revealOrder, a = r.tail;
		r = r.children;
		var o = tf.current, s = !!(o & 2);
		if (s ? (o = o & 1 | 2, t.flags |= 128) : o &= 1, M(tf, o), W(e, t, r, n), r = R ? hc : 0, !s && e !== null && e.flags & 128) e: for (e = t.child; e !== null;) {
			if (e.tag === 13) e.memoizedState !== null && hg(e, n, t);
			else if (e.tag === 19) hg(e, n, t);
			else if (e.child !== null) {
				e.child.return = e, e = e.child;
				continue;
			}
			if (e === t) break;
			for (; e.sibling === null;) {
				if (e.return === null || e.return === t) break e;
				e = e.return;
			}
			e.sibling.return = e.return, e = e.sibling;
		}
		switch (i) {
			case "forwards":
				for (n = t.child, i = null; n !== null;) (e = n.alternate) !== null && nf(e) === null && (i = n), n = n.sibling;
				(n = i) === null ? (i = t.child, t.child = null) : (i = n.sibling, n.sibling = null), gg(t, !1, i, n, a, r);
				break;
			case "backwards":
			case "unstable_legacy-backwards":
				for (n = null, i = t.child, t.child = null; i !== null;) {
					if ((e = i.alternate) !== null && nf(e) === null) {
						t.child = i;
						break;
					}
					e = i.sibling, i.sibling = n, n = i, i = e;
				}
				gg(t, !0, n, null, a, r);
				break;
			case "together":
				gg(t, !1, null, null, void 0, r);
				break;
			default: t.memoizedState = null;
		}
		return t.child;
	}
	function vg(e, t, n) {
		if (e !== null && (t.dependencies = e.dependencies), o0 |= t.lanes, (n & t.childLanes) === 0) {
			if (e !== null) {
				if (vl(e, t, n, !1), (n & t.childLanes) === 0) return null;
			} else return null;
		}
		if (e !== null && t.child !== e.child) throw Error(i(153));
		if (t.child !== null) {
			for (e = t.child, n = rc(e, e.pendingProps), t.child = n, n.return = t; e.sibling !== null;) e = e.sibling, n = n.sibling = rc(e, e.pendingProps), n.return = t;
			n.sibling = null;
		}
		return t.child;
	}
	function yg(e, t) {
		return (e.lanes & t) !== 0 || !!((e = e.dependencies) !== null && yl(e));
	}
	function bg(e, t, n) {
		if (e !== null) {
			if (e.memoizedProps !== t.pendingProps) bh = !0;
			else {
				if (!yg(e, n) && !(t.flags & 128)) return bh = !1, function(e, t, n) {
					switch (t.tag) {
						case 3:
							pe(t, t.stateNode.containerInfo), ml(t, eu, e.memoizedState.cache), cl();
							break;
						case 27:
						case 5:
							he(t);
							break;
						case 4:
							pe(t, t.stateNode.containerInfo);
							break;
						case 10:
							ml(t, t.type, t.memoizedProps.value);
							break;
						case 31:
							if (t.memoizedState !== null) return t.flags |= 128, wd(t), null;
							break;
						case 13:
							var r = t.memoizedState;
							if (r !== null) return r.dehydrated === null ? (n & t.child.childLanes) === 0 ? (Cd(t), (e = vg(e, t, n)) === null ? null : e.sibling) : dg(e, t, n) : (Cd(t), t.flags |= 128, null);
							Cd(t);
							break;
						case 19:
							var i = !!(e.flags & 128);
							if (r = (n & t.childLanes) !== 0, r ||= (vl(e, t, n, !1), (n & t.childLanes) !== 0), i) {
								if (r) return _g(e, t, n);
								t.flags |= 128;
							}
							if ((i = t.memoizedState) !== null && (i.rendering = null, i.tail = null, i.lastEffect = null), M(tf, tf.current), r) break;
							return null;
						case 22: return t.lanes = 0, wh(e, t, n, t.pendingProps);
						case 24: ml(t, eu, e.memoizedState.cache);
					}
					return vg(e, t, n);
				}(e, t, n);
				bh = !!(e.flags & 131072);
			}
		} else bh = !1, R && t.flags & 1048576 && Sc(t, hc, t.index);
		switch (t.lanes = 0, t.tag) {
			case 16:
				e: {
					var r = t.pendingProps;
					if (e = bu(t.elementType), t.type = e, typeof e == "function") nc(e) ? (r = lh(e, r), t.tag = 1, t = og(null, t, e, r, n)) : (t.tag = 0, t = ig(null, t, e, r, n));
					else {
						if (e != null) {
							var a = e.$$typeof;
							if (a === S) {
								t.tag = 11, t = xh(null, t, e, r, n);
								break e;
							}
							if (a === te) {
								t.tag = 14, t = Sh(null, t, e, r, n);
								break e;
							}
						}
						throw t = O(e) || e, Error(i(306, t, ""));
					}
				}
				return t;
			case 0: return ig(e, t, t.type, t.pendingProps, n);
			case 1: return r = t.type, a = lh(r, t.pendingProps), og(e, t, r, a, n);
			case 3:
				e: {
					if (pe(t, t.stateNode.containerInfo), e === null) throw Error(i(387));
					r = t.pendingProps;
					var o = t.memoizedState;
					a = o.element, od(e, t), pd(t, r, null, n);
					var s = t.memoizedState;
					if (r = s.cache, ml(t, eu, r), r !== o.cache && _l(t, [eu], n, !0), fd(), r = s.element, o.isDehydrated) {
						if (o = {
							element: r,
							isDehydrated: !1,
							cache: s.cache
						}, t.updateQueue.baseState = o, t.memoizedState = o, t.flags & 256) {
							t = sg(e, t, r, n);
							break e;
						}
						if (r !== a) {
							a = dc(Error(i(424)), t), ul(a), t = sg(e, t, r, n);
							break e;
						}
						for (e = (e = t.stateNode.containerInfo).nodeType === 9 ? e.body : e.nodeName === "HTML" ? e.ownerDocument.body : e, el = g4(e.firstChild), Ec = t, R = !0, tl = null, nl = !0, n = rd(t, null, r, n), t.child = n; n;) n.flags = n.flags & -3 | 4096, n = n.sibling;
					} else {
						if (cl(), r === a) {
							t = vg(e, t, n);
							break e;
						}
						W(e, t, r, n);
					}
					t = t.child;
				}
				return t;
			case 26: return rg(e, t), e === null ? (n = t3(t.type, null, t.pendingProps, null)) ? t.memoizedState = n : R || (n = t.type, e = t.pendingProps, r = C2(de.current).createElement(n), r[N] = t, r[ln] = e, v2(r, n, e), xn(r), t.stateNode = r) : t.memoizedState = t3(t.type, e.memoizedProps, t.pendingProps, e.memoizedState), null;
			case 27: return he(t), e === null && R && (r = t.stateNode = b4(t.type, t.pendingProps, de.current), Ec = t, nl = !0, a = el, o4(t.type) ? (_4 = a, el = g4(r.firstChild)) : el = a), W(e, t, t.pendingProps.children, n), rg(e, t), e === null && (t.flags |= 4194304), t.child;
			case 5: return e === null && R && ((a = r = el) && ((r = u4(r, t.type, t.pendingProps, nl)) === null ? a = !1 : (t.stateNode = r, Ec = t, el = g4(r.firstChild), nl = !1, a = !0)), a || il(t)), he(t), a = t.type, o = t.pendingProps, s = e === null ? null : e.memoizedProps, r = o.children, E2(a, o) ? r = null : s !== null && E2(a, s) && (t.flags |= 32), t.memoizedState !== null && (a = hf(e, t, vf, null, null, n), S3._currentValue = a), rg(e, t), W(e, t, r, n), t.child;
			case 6: return e === null && R && ((e = n = el) && ((n = d4(n, t.pendingProps, nl)) === null ? e = !1 : (t.stateNode = n, Ec = t, el = null, e = !0)), e || il(t)), null;
			case 13: return dg(e, t, n);
			case 4: return pe(t, t.stateNode.containerInfo), r = t.pendingProps, e === null ? t.child = nd(t, null, r, n) : W(e, t, r, n), t.child;
			case 11: return xh(e, t, t.type, t.pendingProps, n);
			case 7: return W(e, t, t.pendingProps, n), t.child;
			case 8:
			case 12: return W(e, t, t.pendingProps.children, n), t.child;
			case 10: return r = t.pendingProps, ml(t, t.type, r.value), W(e, t, r.children, n), t.child;
			case 9: return a = t.type._context, r = t.pendingProps.children, bl(t), a = xl(a), r = r(a), t.flags |= 1, W(e, t, r, n), t.child;
			case 14: return Sh(e, t, t.type, t.pendingProps, n);
			case 15: return Ch(e, t, t.type, t.pendingProps, n);
			case 19: return _g(e, t, n);
			case 31: return ng(e, t, n);
			case 22: return wh(e, t, n, t.pendingProps);
			case 24: return bl(t), r = xl(eu), e === null ? ((a = du()) === null && (a = q, o = tu(), a.pooledCache = o, o.refCount++, o !== null && (a.pooledCacheLanes |= n), a = o), t.memoizedState = {
				parent: r,
				cache: a
			}, ad(t), ml(t, eu, a)) : ((e.lanes & n) !== 0 && (od(e, t), pd(t, null, null, n), fd()), a = e.memoizedState, o = t.memoizedState, a.parent === r ? (r = o.cache, ml(t, eu, r), r !== a.cache && _l(t, [eu], n, !0)) : (a = {
				parent: r,
				cache: r
			}, t.memoizedState = a, t.lanes === 0 && (t.memoizedState = t.updateQueue.baseState = a), ml(t, eu, r))), W(e, t, t.pendingProps.children, n), t.child;
			case 29: throw t.pendingProps;
		}
		throw Error(i(156, t.tag));
	}
	function xg(e) {
		e.flags |= 4;
	}
	function Sg(e, t, n, r, i) {
		if ((t = !!(e.mode & 32)) && (t = !1), t) {
			if (e.flags |= 16777216, (i & 335544128) === i) {
				if (e.stateNode.complete) e.flags |= 8192;
				else if (fv()) e.flags |= 8192;
				else throw z = _u, hu;
			}
		} else e.flags &= -16777217;
	}
	function Cg(e, t) {
		if (t.type !== "stylesheet" || t.state.loading & 4) e.flags &= -16777217;
		else if (e.flags |= 16777216, !h3(t)) {
			if (fv()) e.flags |= 8192;
			else throw z = _u, hu;
		}
	}
	function wg(e, t) {
		t !== null && (e.flags |= 4), e.flags & 16384 && (t = e.tag === 22 ? 536870912 : wt(), e.lanes |= t, u0 |= t);
	}
	function Tg(e, t) {
		if (!R) switch (e.tailMode) {
			case "hidden":
				t = e.tail;
				for (var n = null; t !== null;) t.alternate !== null && (n = t), t = t.sibling;
				n === null ? e.tail = null : n.sibling = null;
				break;
			case "collapsed":
				n = e.tail;
				for (var r = null; n !== null;) n.alternate !== null && (r = n), n = n.sibling;
				r === null ? t || e.tail === null ? e.tail = null : e.tail.sibling = null : r.sibling = null;
		}
	}
	function G(e) {
		var t = e.alternate !== null && e.alternate.child === e.child, n = 0, r = 0;
		if (t) for (var i = e.child; i !== null;) n |= i.lanes | i.childLanes, r |= i.subtreeFlags & 65011712, r |= i.flags & 65011712, i.return = e, i = i.sibling;
		else for (i = e.child; i !== null;) n |= i.lanes | i.childLanes, r |= i.subtreeFlags, r |= i.flags, i.return = e, i = i.sibling;
		return e.subtreeFlags |= r, e.childLanes = n, t;
	}
	function Eg(e, t, n) {
		var r = t.pendingProps;
		switch (wc(t), t.tag) {
			case 16:
			case 15:
			case 0:
			case 11:
			case 7:
			case 8:
			case 12:
			case 9:
			case 14:
			case 1: return G(t), null;
			case 3: return n = t.stateNode, r = null, e !== null && (r = e.memoizedState.cache), t.memoizedState.cache !== r && (t.flags |= 2048), hl(eu), me(), n.pendingContext && (n.context = n.pendingContext, n.pendingContext = null), (e === null || e.child === null) && (sl(t) ? xg(t) : e === null || e.memoizedState.isDehydrated && !(t.flags & 256) || (t.flags |= 1024, ll())), G(t), null;
			case 26:
				var a = t.type, o = t.memoizedState;
				return e === null ? (xg(t), o === null ? (G(t), Sg(t, a, null, r, n)) : (G(t), Cg(t, o))) : o ? o === e.memoizedState ? (G(t), t.flags &= -16777217) : (xg(t), G(t), Cg(t, o)) : ((e = e.memoizedProps) !== r && xg(t), G(t), Sg(t, a, e, r, n)), null;
			case 27:
				if (ge(t), n = de.current, a = t.type, e !== null && t.stateNode != null) e.memoizedProps !== r && xg(t);
				else {
					if (!r) {
						if (t.stateNode === null) throw Error(i(166));
						return G(t), null;
					}
					e = le.current, sl(t) ? al(t, e) : (e = b4(a, r, n), t.stateNode = e, xg(t));
				}
				return G(t), null;
			case 5:
				if (ge(t), a = t.type, e !== null && t.stateNode != null) e.memoizedProps !== r && xg(t);
				else {
					if (!r) {
						if (t.stateNode === null) throw Error(i(166));
						return G(t), null;
					}
					if (o = le.current, sl(t)) al(t, o);
					else {
						var s = C2(de.current);
						switch (o) {
							case 1:
								o = s.createElementNS("http://www.w3.org/2000/svg", a);
								break;
							case 2:
								o = s.createElementNS("http://www.w3.org/1998/Math/MathML", a);
								break;
							default: switch (a) {
								case "svg":
									o = s.createElementNS("http://www.w3.org/2000/svg", a);
									break;
								case "math":
									o = s.createElementNS("http://www.w3.org/1998/Math/MathML", a);
									break;
								case "script":
									o = s.createElement("div"), o.innerHTML = "<script><\/script>", o = o.removeChild(o.firstChild);
									break;
								case "select":
									o = typeof r.is == "string" ? s.createElement("select", { is: r.is }) : s.createElement("select"), r.multiple ? o.multiple = !0 : r.size && (o.size = r.size);
									break;
								default: o = typeof r.is == "string" ? s.createElement(a, { is: r.is }) : s.createElement(a);
							}
						}
						o[N] = t, o[ln] = r;
						e: for (s = t.child; s !== null;) {
							if (s.tag === 5 || s.tag === 6) o.appendChild(s.stateNode);
							else if (s.tag !== 4 && s.tag !== 27 && s.child !== null) {
								s.child.return = s, s = s.child;
								continue;
							}
							if (s === t) break;
							for (; s.sibling === null;) {
								if (s.return === null || s.return === t) break e;
								s = s.return;
							}
							s.sibling.return = s.return, s = s.sibling;
						}
						switch (t.stateNode = o, v2(o, a, r), a) {
							case "button":
							case "input":
							case "select":
							case "textarea":
								r = !!r.autoFocus;
								break;
							case "img":
								r = !0;
								break;
							default: r = !1;
						}
						r && xg(t);
					}
				}
				return G(t), Sg(t, t.type, e === null ? null : e.memoizedProps, t.pendingProps, n), null;
			case 6:
				if (e && t.stateNode != null) e.memoizedProps !== r && xg(t);
				else {
					if (typeof r != "string" && t.stateNode === null) throw Error(i(166));
					if (e = de.current, sl(t)) {
						if (e = t.stateNode, n = t.memoizedProps, r = null, (a = Ec) !== null) switch (a.tag) {
							case 27:
							case 5: r = a.memoizedProps;
						}
						e[N] = t, (e = !!(e.nodeValue === n || r !== null && !0 === r.suppressHydrationWarning || g2(e.nodeValue, n))) || il(t, !0);
					} else e = C2(e).createTextNode(r), e[N] = t, t.stateNode = e;
				}
				return G(t), null;
			case 31:
				if (n = t.memoizedState, e === null || e.memoizedState !== null) {
					if (r = sl(t), n !== null) {
						if (e === null) {
							if (!r) throw Error(i(318));
							if (e = t.memoizedState, !(e = e === null ? null : e.dehydrated)) throw Error(i(557));
							e[N] = t;
						} else cl(), !(t.flags & 128) && (t.memoizedState = null), t.flags |= 4;
						G(t), e = !1;
					} else n = ll(), e !== null && e.memoizedState !== null && (e.memoizedState.hydrationErrors = n), e = !0;
					if (!e) return t.flags & 256 ? (ef(t), t) : (ef(t), null);
					if (t.flags & 128) throw Error(i(558));
				}
				return G(t), null;
			case 13:
				if (r = t.memoizedState, e === null || e.memoizedState !== null && e.memoizedState.dehydrated !== null) {
					if (a = sl(t), r !== null && r.dehydrated !== null) {
						if (e === null) {
							if (!a) throw Error(i(318));
							if (a = t.memoizedState, !(a = a === null ? null : a.dehydrated)) throw Error(i(317));
							a[N] = t;
						} else cl(), !(t.flags & 128) && (t.memoizedState = null), t.flags |= 4;
						G(t), a = !1;
					} else a = ll(), e !== null && e.memoizedState !== null && (e.memoizedState.hydrationErrors = a), a = !0;
					if (!a) return t.flags & 256 ? (ef(t), t) : (ef(t), null);
				}
				return ef(t), t.flags & 128 ? (t.lanes = n, t) : (n = r !== null, e = e !== null && e.memoizedState !== null, n && (r = t.child, a = null, r.alternate !== null && r.alternate.memoizedState !== null && r.alternate.memoizedState.cachePool !== null && (a = r.alternate.memoizedState.cachePool.pool), o = null, r.memoizedState !== null && r.memoizedState.cachePool !== null && (o = r.memoizedState.cachePool.pool), o !== a && (r.flags |= 2048)), n !== e && n && (t.child.flags |= 8192), wg(t, t.updateQueue), G(t), null);
			case 4: return me(), e === null && o2(t.stateNode.containerInfo), G(t), null;
			case 10: return hl(t.type), G(t), null;
			case 19:
				if (j(tf), (r = t.memoizedState) === null) return G(t), null;
				if (a = !!(t.flags & 128), (o = r.rendering) === null) {
					if (a) Tg(r, !1);
					else {
						if (a0 !== 0 || e !== null && e.flags & 128) for (e = t.child; e !== null;) {
							if ((o = nf(e)) !== null) {
								for (t.flags |= 128, Tg(r, !1), e = o.updateQueue, t.updateQueue = e, wg(t, e), t.subtreeFlags = 0, e = n, n = t.child; n !== null;) ic(n, e), n = n.sibling;
								return M(tf, tf.current & 1 | 2), R && xc(t, r.treeForkCount), t.child;
							}
							e = e.sibling;
						}
						r.tail !== null && nt() > g0 && (t.flags |= 128, a = !0, Tg(r, !1), t.lanes = 4194304);
					}
				} else {
					if (!a) {
						if ((e = nf(o)) !== null) {
							if (t.flags |= 128, a = !0, e = e.updateQueue, t.updateQueue = e, wg(t, e), Tg(r, !0), r.tail === null && r.tailMode === "hidden" && !o.alternate && !R) return G(t), null;
						} else 2 * nt() - r.renderingStartTime > g0 && n !== 536870912 && (t.flags |= 128, a = !0, Tg(r, !1), t.lanes = 4194304);
					}
					r.isBackwards ? (o.sibling = t.child, t.child = o) : ((e = r.last) === null ? t.child = o : e.sibling = o, r.last = o);
				}
				return r.tail === null ? (G(t), null) : (e = r.tail, r.rendering = e, r.tail = e.sibling, r.renderingStartTime = nt(), e.sibling = null, n = tf.current, M(tf, a ? n & 1 | 2 : n & 1), R && xc(t, r.treeForkCount), e);
			case 22:
			case 23: return ef(t), bd(), r = t.memoizedState !== null, e === null ? r && (t.flags |= 8192) : e.memoizedState !== null !== r && (t.flags |= 8192), r ? n & 536870912 && !(t.flags & 128) && (G(t), t.subtreeFlags & 6 && (t.flags |= 8192)) : G(t), (n = t.updateQueue) !== null && wg(t, n.retryQueue), n = null, e !== null && e.memoizedState !== null && e.memoizedState.cachePool !== null && (n = e.memoizedState.cachePool.pool), r = null, t.memoizedState !== null && t.memoizedState.cachePool !== null && (r = t.memoizedState.cachePool.pool), r !== n && (t.flags |= 2048), e !== null && j(uu), null;
			case 24: return n = null, e !== null && (n = e.memoizedState.cache), t.memoizedState.cache !== n && (t.flags |= 2048), hl(eu), G(t), null;
			case 25:
			case 30: return null;
		}
		throw Error(i(156, t.tag));
	}
	function e_(e, t) {
		switch (wc(t), t.tag) {
			case 1: return (e = t.flags) & 65536 ? (t.flags = e & -65537 | 128, t) : null;
			case 3: return hl(eu), me(), (e = t.flags) & 65536 && !(e & 128) ? (t.flags = e & -65537 | 128, t) : null;
			case 26:
			case 27:
			case 5: return ge(t), null;
			case 31:
				if (t.memoizedState !== null) {
					if (ef(t), t.alternate === null) throw Error(i(340));
					cl();
				}
				return (e = t.flags) & 65536 ? (t.flags = e & -65537 | 128, t) : null;
			case 13:
				if (ef(t), (e = t.memoizedState) !== null && e.dehydrated !== null) {
					if (t.alternate === null) throw Error(i(340));
					cl();
				}
				return (e = t.flags) & 65536 ? (t.flags = e & -65537 | 128, t) : null;
			case 19: return j(tf), null;
			case 4: return me(), null;
			case 10: return hl(t.type), null;
			case 22:
			case 23: return ef(t), bd(), e !== null && j(uu), (e = t.flags) & 65536 ? (t.flags = e & -65537 | 128, t) : null;
			case 24: return hl(eu), null;
			default: return null;
		}
	}
	function t_(e, t) {
		switch (wc(t), t.tag) {
			case 3:
				hl(eu), me();
				break;
			case 26:
			case 27:
			case 5:
				ge(t);
				break;
			case 4:
				me();
				break;
			case 31:
				t.memoizedState !== null && ef(t);
				break;
			case 13:
				ef(t);
				break;
			case 19:
				j(tf);
				break;
			case 10:
				hl(t.type);
				break;
			case 22:
			case 23:
				ef(t), bd(), e !== null && j(uu);
				break;
			case 24: hl(eu);
		}
	}
	function n_(e, t) {
		try {
			var n = t.updateQueue, r = n === null ? null : n.lastEffect;
			if (r !== null) {
				var i = r.next;
				n = i;
				do {
					if ((n.tag & e) === e) {
						r = void 0;
						var a = n.create, o = n.inst;
						r = a(), o.destroy = r;
					}
					n = n.next;
				} while (n !== i);
			}
		} catch (e) {
			Z(t, t.return, e);
		}
	}
	function r_(e, t, n) {
		try {
			var r = t.updateQueue, i = r === null ? null : r.lastEffect;
			if (i !== null) {
				var a = i.next;
				r = a;
				do {
					if ((r.tag & e) === e) {
						var o = r.inst, s = o.destroy;
						if (s !== void 0) {
							o.destroy = void 0, i = t;
							var c = n, l = s;
							try {
								l();
							} catch (e) {
								Z(i, c, e);
							}
						}
					}
					r = r.next;
				} while (r !== a);
			}
		} catch (e) {
			Z(t, t.return, e);
		}
	}
	function i_(e) {
		var t = e.updateQueue;
		if (t !== null) {
			var n = e.stateNode;
			try {
				hd(t, n);
			} catch (t) {
				Z(e, e.return, t);
			}
		}
	}
	function a_(e, t, n) {
		n.props = lh(e.type, e.memoizedProps), n.state = e.memoizedState;
		try {
			n.componentWillUnmount();
		} catch (n) {
			Z(e, t, n);
		}
	}
	function o_(e, t) {
		try {
			var n = e.ref;
			if (n !== null) {
				switch (e.tag) {
					case 26:
					case 27:
					case 5:
						var r = e.stateNode;
						break;
					default: r = e.stateNode;
				}
				typeof n == "function" ? e.refCleanup = n(r) : n.current = r;
			}
		} catch (n) {
			Z(e, t, n);
		}
	}
	function s_(e, t) {
		var n = e.ref, r = e.refCleanup;
		if (n !== null) {
			if (typeof r == "function") try {
				r();
			} catch (n) {
				Z(e, t, n);
			} finally {
				e.refCleanup = null, (e = e.alternate) != null && (e.refCleanup = null);
			}
			else if (typeof n == "function") try {
				n(null);
			} catch (n) {
				Z(e, t, n);
			}
			else n.current = null;
		}
	}
	function c_(e) {
		var t = e.type, n = e.memoizedProps, r = e.stateNode;
		try {
			switch (t) {
				case "button":
				case "input":
				case "select":
				case "textarea":
					n.autoFocus && r.focus();
					break;
				case "img": n.src ? r.src = n.src : n.srcSet && (r.srcset = n.srcSet);
			}
		} catch (t) {
			Z(e, e.return, t);
		}
	}
	function l_(e, t, n) {
		try {
			var r = e.stateNode;
			y2(r, e.type, n, t), r[ln] = t;
		} catch (t) {
			Z(e, e.return, t);
		}
	}
	function u_(e) {
		return e.tag === 5 || e.tag === 3 || e.tag === 26 || e.tag === 27 && o4(e.type) || e.tag === 4;
	}
	function d_(e) {
		e: for (;;) {
			for (; e.sibling === null;) {
				if (e.return === null || u_(e.return)) return null;
				e = e.return;
			}
			for (e.sibling.return = e.return, e = e.sibling; e.tag !== 5 && e.tag !== 6 && e.tag !== 18;) {
				if (e.tag === 27 && o4(e.type) || e.flags & 2 || e.child === null || e.tag === 4) continue e;
				e.child.return = e, e = e.child;
			}
			if (!(e.flags & 2)) return e.stateNode;
		}
	}
	function f_(e, t, n) {
		var r = e.tag;
		if (r === 5 || r === 6) e = e.stateNode, t ? (n.nodeType === 9 ? n.body : n.nodeName === "HTML" ? n.ownerDocument.body : n).insertBefore(e, t) : ((t = n.nodeType === 9 ? n.body : n.nodeName === "HTML" ? n.ownerDocument.body : n).appendChild(e), (n = n._reactRootContainer) != null || t.onclick !== null || (t.onclick = I));
		else if (r !== 4 && (r === 27 && o4(e.type) && (n = e.stateNode, t = null), (e = e.child) !== null)) for (f_(e, t, n), e = e.sibling; e !== null;) f_(e, t, n), e = e.sibling;
	}
	function p_(e, t, n) {
		var r = e.tag;
		if (r === 5 || r === 6) e = e.stateNode, t ? n.insertBefore(e, t) : n.appendChild(e);
		else if (r !== 4 && (r === 27 && o4(e.type) && (n = e.stateNode), (e = e.child) !== null)) for (p_(e, t, n), e = e.sibling; e !== null;) p_(e, t, n), e = e.sibling;
	}
	function m_(e) {
		var t = e.stateNode, n = e.memoizedProps;
		try {
			for (var r = e.type, i = t.attributes; i.length;) t.removeAttributeNode(i[0]);
			v2(t, r, n), t[N] = e, t[ln] = n;
		} catch (t) {
			Z(e, e.return, t);
		}
	}
	var h_ = !1, g_ = !1, __ = !1, v_ = typeof WeakSet == "function" ? WeakSet : Set, y_ = null;
	function b_(e, t) {
		if (e = e.containerInfo, x2 = n6, e = xo(e), So(e)) {
			if ("selectionStart" in e) var n = {
				start: e.selectionStart,
				end: e.selectionEnd
			};
			else e: {
				n = (n = e.ownerDocument) && n.defaultView || window;
				var r = n.getSelection && n.getSelection();
				if (r && r.rangeCount !== 0) {
					n = r.anchorNode;
					var a = r.anchorOffset, o = r.focusNode;
					r = r.focusOffset;
					try {
						n.nodeType, o.nodeType;
					} catch {
						n = null;
						break e;
					}
					var s = 0, c = -1, l = -1, u = 0, d = 0, f = e, p = null;
					t: for (;;) {
						for (var m; f !== n || a !== 0 && f.nodeType !== 3 || (c = s + a), f !== o || r !== 0 && f.nodeType !== 3 || (l = s + r), f.nodeType === 3 && (s += f.nodeValue.length), (m = f.firstChild) !== null;) p = f, f = m;
						for (;;) {
							if (f === e) break t;
							if (p === n && ++u === a && (c = s), p === o && ++d === r && (l = s), (m = f.nextSibling) !== null) break;
							f = p, p = f.parentNode;
						}
						f = m;
					}
					n = c === -1 || l === -1 ? null : {
						start: c,
						end: l
					};
				} else n = null;
			}
			n ||= {
				start: 0,
				end: 0
			};
		} else n = null;
		for (S2 = {
			focusedElem: e,
			selectionRange: n
		}, n6 = !1, y_ = t; y_ !== null;) if (t = y_, e = t.child, t.subtreeFlags & 1028 && e !== null) e.return = t, y_ = e;
		else for (; y_ !== null;) {
			switch (t = y_, o = t.alternate, e = t.flags, t.tag) {
				case 0:
					if (e & 4 && (e = t.updateQueue, (e = e === null ? null : e.events) !== null)) for (n = 0; n < e.length; n++) a = e[n], a.ref.impl = a.nextImpl;
					break;
				case 11:
				case 15: break;
				case 1:
					if (e & 1024 && o !== null) {
						e = void 0, n = t, a = o.memoizedProps, o = o.memoizedState, r = n.stateNode;
						try {
							var h = lh(n.type, a);
							e = r.getSnapshotBeforeUpdate(h, o), r.__reactInternalSnapshotBeforeUpdate = e;
						} catch (e) {
							Z(n, n.return, e);
						}
					}
					break;
				case 3:
					if (e & 1024) {
						if (e = t.stateNode.containerInfo, (n = e.nodeType) === 9) l4(e);
						else if (n === 1) switch (e.nodeName) {
							case "HEAD":
							case "HTML":
							case "BODY":
								l4(e);
								break;
							default: e.textContent = "";
						}
					}
					break;
				case 5:
				case 26:
				case 27:
				case 6:
				case 4:
				case 17: break;
				default: if (e & 1024) throw Error(i(163));
			}
			if ((e = t.sibling) !== null) {
				e.return = t.return, y_ = e;
				break;
			}
			y_ = t.return;
		}
	}
	function x_(e, t, n) {
		var r = n.flags;
		switch (n.tag) {
			case 0:
			case 11:
			case 15:
				c1(e, n), r & 4 && n_(5, n);
				break;
			case 1:
				if (c1(e, n), r & 4) {
					if (e = n.stateNode, t === null) try {
						e.componentDidMount();
					} catch (e) {
						Z(n, n.return, e);
					}
					else {
						var i = lh(n.type, t.memoizedProps);
						t = t.memoizedState;
						try {
							e.componentDidUpdate(i, t, e.__reactInternalSnapshotBeforeUpdate);
						} catch (e) {
							Z(n, n.return, e);
						}
					}
				}
				r & 64 && i_(n), r & 512 && o_(n, n.return);
				break;
			case 3:
				if (c1(e, n), r & 64 && (e = n.updateQueue) !== null) {
					if (t = null, n.child !== null) switch (n.child.tag) {
						case 27:
						case 5:
						case 1: t = n.child.stateNode;
					}
					try {
						hd(e, t);
					} catch (e) {
						Z(n, n.return, e);
					}
				}
				break;
			case 27: t === null && r & 4 && m_(n);
			case 26:
			case 5:
				c1(e, n), t === null && r & 4 && c_(n), r & 512 && o_(n, n.return);
				break;
			case 12:
				c1(e, n);
				break;
			case 31:
				c1(e, n), r & 4 && e1(e, n);
				break;
			case 13:
				c1(e, n), r & 4 && t1(e, n), r & 64 && (e = n.memoizedState) !== null && (e = e.dehydrated) !== null && (n = cy.bind(null, n), h4(e, n));
				break;
			case 22:
				if (!(r = n.memoizedState !== null || h_)) {
					t = t !== null && t.memoizedState !== null || g_, i = h_;
					var a = g_;
					h_ = r, (g_ = t) && !a ? u1(e, n, !!(n.subtreeFlags & 8772)) : c1(e, n), h_ = i, g_ = a;
				}
				break;
			case 30: break;
			default: c1(e, n);
		}
	}
	function S_(e) {
		var t = e.alternate;
		t !== null && (e.alternate = null, S_(t)), e.child = null, e.deletions = null, e.sibling = null, e.tag === 5 && (t = e.stateNode) !== null && gn(t), e.stateNode = null, e.return = null, e.dependencies = null, e.memoizedProps = null, e.memoizedState = null, e.pendingProps = null, e.stateNode = null, e.updateQueue = null;
	}
	var C_ = null, w_ = !1;
	function T_(e, t, n) {
		for (n = n.child; n !== null;) E_(e, t, n), n = n.sibling;
	}
	function E_(e, t, n) {
		if (ft && typeof ft.onCommitFiberUnmount == "function") try {
			ft.onCommitFiberUnmount(dt, n);
		} catch {}
		switch (n.tag) {
			case 26:
				g_ || s_(n, t), T_(e, t, n), n.memoizedState ? n.memoizedState.count-- : n.stateNode && (n = n.stateNode).parentNode.removeChild(n);
				break;
			case 27:
				g_ || s_(n, t);
				var r = C_, i = w_;
				o4(n.type) && (C_ = n.stateNode, w_ = !1), T_(e, t, n), x4(n.stateNode), C_ = r, w_ = i;
				break;
			case 5: g_ || s_(n, t);
			case 6:
				if (r = C_, i = w_, C_ = null, T_(e, t, n), C_ = r, w_ = i, C_ !== null) {
					if (w_) try {
						(C_.nodeType === 9 ? C_.body : C_.nodeName === "HTML" ? C_.ownerDocument.body : C_).removeChild(n.stateNode);
					} catch (e) {
						Z(n, t, e);
					}
					else try {
						C_.removeChild(n.stateNode);
					} catch (e) {
						Z(n, t, e);
					}
				}
				break;
			case 18:
				C_ !== null && (w_ ? (e = C_, s4(e.nodeType === 9 ? e.body : e.nodeName === "HTML" ? e.ownerDocument.body : e, n.stateNode), eb(e)) : s4(C_, n.stateNode));
				break;
			case 4:
				r = C_, i = w_, C_ = n.stateNode.containerInfo, w_ = !0, T_(e, t, n), C_ = r, w_ = i;
				break;
			case 0:
			case 11:
			case 14:
			case 15:
				r_(2, n, t), g_ || r_(4, n, t), T_(e, t, n);
				break;
			case 1:
				g_ || (s_(n, t), typeof (r = n.stateNode).componentWillUnmount == "function" && a_(n, t, r)), T_(e, t, n);
				break;
			case 21:
				T_(e, t, n);
				break;
			case 22:
				g_ = (r = g_) || n.memoizedState !== null, T_(e, t, n), g_ = r;
				break;
			default: T_(e, t, n);
		}
	}
	function e1(e, t) {
		if (t.memoizedState === null && (e = t.alternate) !== null && (e = e.memoizedState) !== null) {
			e = e.dehydrated;
			try {
				eb(e);
			} catch (e) {
				Z(t, t.return, e);
			}
		}
	}
	function t1(e, t) {
		if (t.memoizedState === null && (e = t.alternate) !== null && (e = e.memoizedState) !== null && (e = e.dehydrated) !== null) try {
			eb(e);
		} catch (e) {
			Z(t, t.return, e);
		}
	}
	function n1(e, t) {
		var n = function(e) {
			switch (e.tag) {
				case 31:
				case 13:
				case 19:
					var t = e.stateNode;
					return t === null && (t = e.stateNode = new v_()), t;
				case 22: return e = e.stateNode, (t = e._retryCache) === null && (t = e._retryCache = new v_()), t;
				default: throw Error(i(435, e.tag));
			}
		}(e);
		t.forEach(function(t) {
			if (!n.has(t)) {
				n.add(t);
				var r = ly.bind(null, e, t);
				t.then(r, r);
			}
		});
	}
	function r1(e, t) {
		var n = t.deletions;
		if (n !== null) for (var r = 0; r < n.length; r++) {
			var a = n[r], o = e, s = t, c = s;
			e: for (; c !== null;) {
				switch (c.tag) {
					case 27:
						if (o4(c.type)) {
							C_ = c.stateNode, w_ = !1;
							break e;
						}
						break;
					case 5:
						C_ = c.stateNode, w_ = !1;
						break e;
					case 3:
					case 4:
						C_ = c.stateNode.containerInfo, w_ = !0;
						break e;
				}
				c = c.return;
			}
			if (C_ === null) throw Error(i(160));
			E_(o, s, a), C_ = null, w_ = !1, (o = a.alternate) !== null && (o.return = null), a.return = null;
		}
		if (t.subtreeFlags & 13886) for (t = t.child; t !== null;) a1(t, e), t = t.sibling;
	}
	var i1 = null;
	function a1(e, t) {
		var n = e.alternate, r = e.flags;
		switch (e.tag) {
			case 0:
			case 11:
			case 14:
			case 15:
				r1(t, e), o1(e), r & 4 && (r_(3, e, e.return), n_(3, e), r_(5, e, e.return));
				break;
			case 1:
				r1(t, e), o1(e), r & 512 && (g_ || n === null || s_(n, n.return)), r & 64 && h_ && (e = e.updateQueue) !== null && (r = e.callbacks) !== null && (n = e.shared.hiddenCallbacks, e.shared.hiddenCallbacks = n === null ? r : n.concat(r));
				break;
			case 26:
				var a = i1;
				if (r1(t, e), o1(e), r & 512 && (g_ || n === null || s_(n, n.return)), r & 4) {
					var o = n === null ? null : n.memoizedState;
					if (r = e.memoizedState, n === null) {
						if (r === null) {
							if (e.stateNode === null) {
								e: {
									r = e.type, n = e.memoizedProps, a = a.ownerDocument || a;
									t: switch (r) {
										case "title":
											(!(o = a.getElementsByTagName("title")[0]) || o[hn] || o[N] || o.namespaceURI === "http://www.w3.org/2000/svg" || o.hasAttribute("itemprop")) && (o = a.createElement(r), a.head.insertBefore(o, a.querySelector("head > title"))), v2(o, r, n), o[N] = e, xn(o), r = o;
											break e;
										case "link":
											var s = p3("link", "href", a).get(r + (n.href || ""));
											if (s) {
												for (var c = 0; c < s.length; c++) if ((o = s[c]).getAttribute("href") === (n.href == null || n.href === "" ? null : n.href) && o.getAttribute("rel") === (n.rel == null ? null : n.rel) && o.getAttribute("title") === (n.title == null ? null : n.title) && o.getAttribute("crossorigin") === (n.crossOrigin == null ? null : n.crossOrigin)) {
													s.splice(c, 1);
													break t;
												}
											}
											o = a.createElement(r), v2(o, r, n), a.head.appendChild(o);
											break;
										case "meta":
											if (s = p3("meta", "content", a).get(r + (n.content || ""))) {
												for (c = 0; c < s.length; c++) if ((o = s[c]).getAttribute("content") === (n.content == null ? null : "" + n.content) && o.getAttribute("name") === (n.name == null ? null : n.name) && o.getAttribute("property") === (n.property == null ? null : n.property) && o.getAttribute("http-equiv") === (n.httpEquiv == null ? null : n.httpEquiv) && o.getAttribute("charset") === (n.charSet == null ? null : n.charSet)) {
													s.splice(c, 1);
													break t;
												}
											}
											o = a.createElement(r), v2(o, r, n), a.head.appendChild(o);
											break;
										default: throw Error(i(468, r));
									}
									o[N] = e, xn(o), r = o;
								}
								e.stateNode = r;
							} else m3(a, e.type, e.stateNode);
						} else e.stateNode = c3(a, r, e.memoizedProps);
					} else o === r ? r === null && e.stateNode !== null && l_(e, e.memoizedProps, n.memoizedProps) : (o === null ? n.stateNode !== null && (n = n.stateNode).parentNode.removeChild(n) : o.count--, r === null ? m3(a, e.type, e.stateNode) : c3(a, r, e.memoizedProps));
				}
				break;
			case 27:
				r1(t, e), o1(e), r & 512 && (g_ || n === null || s_(n, n.return)), n !== null && r & 4 && l_(e, e.memoizedProps, n.memoizedProps);
				break;
			case 5:
				if (r1(t, e), o1(e), r & 512 && (g_ || n === null || s_(n, n.return)), e.flags & 32) {
					a = e.stateNode;
					try {
						_r(a, "");
					} catch (t) {
						Z(e, e.return, t);
					}
				}
				r & 4 && e.stateNode != null && (a = e.memoizedProps, l_(e, a, n === null ? a : n.memoizedProps)), r & 1024 && (__ = !0);
				break;
			case 6:
				if (r1(t, e), o1(e), r & 4) {
					if (e.stateNode === null) throw Error(i(162));
					r = e.memoizedProps, n = e.stateNode;
					try {
						n.nodeValue = r;
					} catch (t) {
						Z(e, e.return, t);
					}
				}
				break;
			case 3:
				if (f3 = null, a = i1, i1 = w4(t.containerInfo), r1(t, e), i1 = a, o1(e), r & 4 && n !== null && n.memoizedState.isDehydrated) try {
					eb(t.containerInfo);
				} catch (t) {
					Z(e, e.return, t);
				}
				__ && (__ = !1, s1(e));
				break;
			case 4:
				r = i1, i1 = w4(e.stateNode.containerInfo), r1(t, e), o1(e), i1 = r;
				break;
			case 12:
				r1(t, e), o1(e);
				break;
			case 31:
				r1(t, e), o1(e), r & 4 && (r = e.updateQueue) !== null && (e.updateQueue = null, n1(e, r));
				break;
			case 13:
				r1(t, e), o1(e), e.child.flags & 8192 && e.memoizedState !== null != (n !== null && n.memoizedState !== null) && (m0 = nt()), r & 4 && (r = e.updateQueue) !== null && (e.updateQueue = null, n1(e, r));
				break;
			case 22:
				a = e.memoizedState !== null;
				var l = n !== null && n.memoizedState !== null, u = h_, d = g_;
				if (h_ = u || a, g_ = d || l, r1(t, e), g_ = d, h_ = u, o1(e), r & 8192) e: for (t = e.stateNode, t._visibility = a ? t._visibility & -2 : t._visibility | 1, a && (n === null || l || h_ || g_ || l1(e)), n = null, t = e;;) {
					if (t.tag === 5 || t.tag === 26) {
						if (n === null) {
							l = n = t;
							try {
								if (o = l.stateNode, a) typeof (s = o.style).setProperty == "function" ? s.setProperty("display", "none", "important") : s.display = "none";
								else {
									c = l.stateNode;
									var f = l.memoizedProps.style, p = f != null && f.hasOwnProperty("display") ? f.display : null;
									c.style.display = p == null || typeof p == "boolean" ? "" : ("" + p).trim();
								}
							} catch (e) {
								Z(l, l.return, e);
							}
						}
					} else if (t.tag === 6) {
						if (n === null) {
							l = t;
							try {
								l.stateNode.nodeValue = a ? "" : l.memoizedProps;
							} catch (e) {
								Z(l, l.return, e);
							}
						}
					} else if (t.tag === 18) {
						if (n === null) {
							l = t;
							try {
								var m = l.stateNode;
								a ? c4(m, !0) : c4(l.stateNode, !1);
							} catch (e) {
								Z(l, l.return, e);
							}
						}
					} else if ((t.tag !== 22 && t.tag !== 23 || t.memoizedState === null || t === e) && t.child !== null) {
						t.child.return = t, t = t.child;
						continue;
					}
					if (t === e) break;
					for (; t.sibling === null;) {
						if (t.return === null || t.return === e) break e;
						n === t && (n = null), t = t.return;
					}
					n === t && (n = null), t.sibling.return = t.return, t = t.sibling;
				}
				r & 4 && (r = e.updateQueue) !== null && (n = r.retryQueue) !== null && (r.retryQueue = null, n1(e, n));
				break;
			case 19:
				r1(t, e), o1(e), r & 4 && (r = e.updateQueue) !== null && (e.updateQueue = null, n1(e, r));
				break;
			case 30:
			case 21: break;
			default: r1(t, e), o1(e);
		}
	}
	function o1(e) {
		var t = e.flags;
		if (t & 2) {
			try {
				for (var n, r = e.return; r !== null;) {
					if (u_(r)) {
						n = r;
						break;
					}
					r = r.return;
				}
				if (n == null) throw Error(i(160));
				switch (n.tag) {
					case 27:
						var a = n.stateNode;
						p_(e, d_(e), a);
						break;
					case 5:
						var o = n.stateNode;
						n.flags & 32 && (_r(o, ""), n.flags &= -33), p_(e, d_(e), o);
						break;
					case 3:
					case 4:
						var s = n.stateNode.containerInfo;
						f_(e, d_(e), s);
						break;
					default: throw Error(i(161));
				}
			} catch (t) {
				Z(e, e.return, t);
			}
			e.flags &= -3;
		}
		t & 4096 && (e.flags &= -4097);
	}
	function s1(e) {
		if (e.subtreeFlags & 1024) for (e = e.child; e !== null;) {
			var t = e;
			s1(t), t.tag === 5 && t.flags & 1024 && t.stateNode.reset(), e = e.sibling;
		}
	}
	function c1(e, t) {
		if (t.subtreeFlags & 8772) for (t = t.child; t !== null;) x_(e, t.alternate, t), t = t.sibling;
	}
	function l1(e) {
		for (e = e.child; e !== null;) {
			var t = e;
			switch (t.tag) {
				case 0:
				case 11:
				case 14:
				case 15:
					r_(4, t, t.return), l1(t);
					break;
				case 1:
					s_(t, t.return);
					var n = t.stateNode;
					typeof n.componentWillUnmount == "function" && a_(t, t.return, n), l1(t);
					break;
				case 27: x4(t.stateNode);
				case 26:
				case 5:
					s_(t, t.return), l1(t);
					break;
				case 22:
					t.memoizedState === null && l1(t);
					break;
				default: l1(t);
			}
			e = e.sibling;
		}
	}
	function u1(e, t, n) {
		for (n &&= !!(t.subtreeFlags & 8772), t = t.child; t !== null;) {
			var r = t.alternate, i = e, a = t, o = a.flags;
			switch (a.tag) {
				case 0:
				case 11:
				case 15:
					u1(i, a, n), n_(4, a);
					break;
				case 1:
					if (u1(i, a, n), r = a, typeof (i = r.stateNode).componentDidMount == "function") try {
						i.componentDidMount();
					} catch (e) {
						Z(r, r.return, e);
					}
					if (r = a, (i = r.updateQueue) !== null) {
						var s = r.stateNode;
						try {
							var c = i.shared.hiddenCallbacks;
							if (c !== null) for (i.shared.hiddenCallbacks = null, i = 0; i < c.length; i++) md(c[i], s);
						} catch (e) {
							Z(r, r.return, e);
						}
					}
					n && o & 64 && i_(a), o_(a, a.return);
					break;
				case 27: m_(a);
				case 26:
				case 5:
					u1(i, a, n), n && r === null && o & 4 && c_(a), o_(a, a.return);
					break;
				case 12:
					u1(i, a, n);
					break;
				case 31:
					u1(i, a, n), n && o & 4 && e1(i, a);
					break;
				case 13:
					u1(i, a, n), n && o & 4 && t1(i, a);
					break;
				case 22:
					a.memoizedState === null && u1(i, a, n), o_(a, a.return);
					break;
				case 30: break;
				default: u1(i, a, n);
			}
			t = t.sibling;
		}
	}
	function d1(e, t) {
		var n = null;
		e !== null && e.memoizedState !== null && e.memoizedState.cachePool !== null && (n = e.memoizedState.cachePool.pool), e = null, t.memoizedState !== null && t.memoizedState.cachePool !== null && (e = t.memoizedState.cachePool.pool), e !== n && (e != null && e.refCount++, n != null && nu(n));
	}
	function f1(e, t) {
		e = null, t.alternate !== null && (e = t.alternate.memoizedState.cache), (t = t.memoizedState.cache) !== e && (t.refCount++, e != null && nu(e));
	}
	function p1(e, t, n, r) {
		if (t.subtreeFlags & 10256) for (t = t.child; t !== null;) m1(e, t, n, r), t = t.sibling;
	}
	function m1(e, t, n, r) {
		var i = t.flags;
		switch (t.tag) {
			case 0:
			case 11:
			case 15:
				p1(e, t, n, r), i & 2048 && n_(9, t);
				break;
			case 1:
				p1(e, t, n, r);
				break;
			case 3:
				p1(e, t, n, r), i & 2048 && (e = null, t.alternate !== null && (e = t.alternate.memoizedState.cache), (t = t.memoizedState.cache) !== e && (t.refCount++, e != null && nu(e)));
				break;
			case 12:
				if (i & 2048) {
					p1(e, t, n, r), e = t.stateNode;
					try {
						var a = t.memoizedProps, o = a.id, s = a.onPostCommit;
						typeof s == "function" && s(o, t.alternate === null ? "mount" : "update", e.passiveEffectDuration, -0);
					} catch (e) {
						Z(t, t.return, e);
					}
				} else p1(e, t, n, r);
				break;
			case 31:
			case 13:
				p1(e, t, n, r);
				break;
			case 23: break;
			case 22:
				a = t.stateNode, o = t.alternate, t.memoizedState === null ? a._visibility & 2 ? p1(e, t, n, r) : (a._visibility |= 2, h1(e, t, n, r, !!(t.subtreeFlags & 10256))) : a._visibility & 2 ? p1(e, t, n, r) : g1(e, t), i & 2048 && d1(o, t);
				break;
			case 24:
				p1(e, t, n, r), i & 2048 && f1(t.alternate, t);
				break;
			default: p1(e, t, n, r);
		}
	}
	function h1(e, t, n, r, i) {
		for (i &&= !!(t.subtreeFlags & 10256), t = t.child; t !== null;) {
			var a = e, o = t, s = n, c = r, l = o.flags;
			switch (o.tag) {
				case 0:
				case 11:
				case 15:
					h1(a, o, s, c, i), n_(8, o);
					break;
				case 23: break;
				case 22:
					var u = o.stateNode;
					o.memoizedState === null ? (u._visibility |= 2, h1(a, o, s, c, i)) : u._visibility & 2 ? h1(a, o, s, c, i) : g1(a, o), i && l & 2048 && d1(o.alternate, o);
					break;
				case 24:
					h1(a, o, s, c, i), i && l & 2048 && f1(o.alternate, o);
					break;
				default: h1(a, o, s, c, i);
			}
			t = t.sibling;
		}
	}
	function g1(e, t) {
		if (t.subtreeFlags & 10256) for (t = t.child; t !== null;) {
			var n = e, r = t, i = r.flags;
			switch (r.tag) {
				case 22:
					g1(n, r), i & 2048 && d1(r.alternate, r);
					break;
				case 24:
					g1(n, r), i & 2048 && f1(r.alternate, r);
					break;
				default: g1(n, r);
			}
			t = t.sibling;
		}
	}
	var _1 = 8192;
	function v1(e, t, n) {
		if (e.subtreeFlags & _1) for (e = e.child; e !== null;) y1(e, t, n), e = e.sibling;
	}
	function y1(e, t, n) {
		switch (e.tag) {
			case 26:
				v1(e, t, n), e.flags & _1 && e.memoizedState !== null && g3(n, i1, e.memoizedState, e.memoizedProps);
				break;
			case 5:
				v1(e, t, n);
				break;
			case 3:
			case 4:
				var r = i1;
				i1 = w4(e.stateNode.containerInfo), v1(e, t, n), i1 = r;
				break;
			case 22:
				e.memoizedState === null && ((r = e.alternate) !== null && r.memoizedState !== null ? (r = _1, _1 = 16777216, v1(e, t, n), _1 = r) : v1(e, t, n));
				break;
			default: v1(e, t, n);
		}
	}
	function b1(e) {
		var t = e.alternate;
		if (t !== null && (e = t.child) !== null) {
			t.child = null;
			do
				t = e.sibling, e.sibling = null, e = t;
			while (e !== null);
		}
	}
	function x1(e) {
		var t = e.deletions;
		if (e.flags & 16) {
			if (t !== null) for (var n = 0; n < t.length; n++) {
				var r = t[n];
				y_ = r, w1(r, e);
			}
			b1(e);
		}
		if (e.subtreeFlags & 10256) for (e = e.child; e !== null;) S1(e), e = e.sibling;
	}
	function S1(e) {
		switch (e.tag) {
			case 0:
			case 11:
			case 15:
				x1(e), e.flags & 2048 && r_(9, e, e.return);
				break;
			case 3:
			case 12:
				x1(e);
				break;
			case 22:
				var t = e.stateNode;
				e.memoizedState !== null && t._visibility & 2 && (e.return === null || e.return.tag !== 13) ? (t._visibility &= -3, C1(e)) : x1(e);
				break;
			default: x1(e);
		}
	}
	function C1(e) {
		var t = e.deletions;
		if (e.flags & 16) {
			if (t !== null) for (var n = 0; n < t.length; n++) {
				var r = t[n];
				y_ = r, w1(r, e);
			}
			b1(e);
		}
		for (e = e.child; e !== null;) {
			switch ((t = e).tag) {
				case 0:
				case 11:
				case 15:
					r_(8, t, t.return), C1(t);
					break;
				case 22:
					(n = t.stateNode)._visibility & 2 && (n._visibility &= -3, C1(t));
					break;
				default: C1(t);
			}
			e = e.sibling;
		}
	}
	function w1(e, t) {
		for (; y_ !== null;) {
			var n = y_;
			switch (n.tag) {
				case 0:
				case 11:
				case 15:
					r_(8, n, t);
					break;
				case 23:
				case 22:
					if (n.memoizedState !== null && n.memoizedState.cachePool !== null) {
						var r = n.memoizedState.cachePool.pool;
						r != null && r.refCount++;
					}
					break;
				case 24: nu(n.memoizedState.cache);
			}
			if ((r = n.child) !== null) r.return = n, y_ = r;
			else for (n = e; y_ !== null;) {
				r = y_;
				var i = r.sibling, a = r.return;
				if (S_(r), r === n) {
					y_ = null;
					break;
				}
				if (i !== null) {
					i.return = a, y_ = i;
					break;
				}
				y_ = a;
			}
		}
	}
	var T1 = {
		getCacheForType: function(e) {
			var t = xl(eu), n = t.data.get(e);
			return n === void 0 && (n = e(), t.data.set(e, n)), n;
		},
		cacheSignal: function() {
			return xl(eu).controller.signal;
		}
	}, E1 = typeof WeakMap == "function" ? WeakMap : Map, K = 0, q = null, J = null, Y = 0, X = 0, e0 = null, t0 = !1, n0 = !1, r0 = !1, i0 = 0, a0 = 0, o0 = 0, s0 = 0, c0 = 0, l0 = 0, u0 = 0, d0 = null, f0 = null, p0 = !1, m0 = 0, h0 = 0, g0 = 1e400, _0 = null, v0 = null, y0 = 0, b0 = null, x0 = null, S0 = 0, C0 = 0, w0 = null, T0 = null, E0 = 0, ev = null;
	function tv() {
		return K & 2 && Y !== 0 ? Y & -Y : k.T === null ? on() : Cy();
	}
	function nv() {
		if (l0 === 0) {
			if (!(Y & 536870912) || R) {
				var e = vt;
				!((vt <<= 1) & 3932160) && (vt = 262144), l0 = e;
			} else l0 = 536870912;
		}
		return (e = xd.current) !== null && (e.flags |= 32), l0;
	}
	function rv(e, t, n) {
		(e === q && (X === 2 || X === 9) || e.cancelPendingCommit !== null) && (uv(e, 0), sv(e, Y, l0, !1)), Et(e, n), K & 2 && e === q || (e === q && (!(K & 2) && (s0 |= n), a0 === 4 && sv(e, Y, l0, !1)), gy(e));
	}
	function iv(e, t, n) {
		if (K & 6) throw Error(i(327));
		var r = !n && !(t & 127) && (t & e.expiredLanes) === 0 || St(e, t), a = r ? function(e, t) {
			var n = K;
			K |= 2;
			var r = pv(), a = mv();
			q !== e || Y !== t ? (_0 = null, g0 = nt() + 500, uv(e, t)) : n0 = St(e, t);
			e: do
				try {
					if (X !== 0 && J !== null) {
						t = J;
						var o = e0;
						t: switch (X) {
							case 1:
								X = 0, e0 = null, xv(e, t, o, 1);
								break;
							case 2:
							case 9:
								if (vu(o)) {
									X = 0, e0 = null, bv(t);
									break;
								}
								t = function() {
									X !== 2 && X !== 9 || q !== e || (X = 7), gy(e);
								}, o.then(t, t);
								break e;
							case 3:
								X = 7;
								break e;
							case 4:
								X = 5;
								break e;
							case 7:
								vu(o) ? (X = 0, e0 = null, bv(t)) : (X = 0, e0 = null, xv(e, t, o, 7));
								break;
							case 5:
								var s = null;
								switch (J.tag) {
									case 26: s = J.memoizedState;
									case 5:
									case 27:
										var c = J;
										if (s ? h3(s) : c.stateNode.complete) {
											X = 0, e0 = null;
											var l = c.sibling;
											if (l !== null) J = l;
											else {
												var u = c.return;
												u === null ? J = null : (J = u, Sv(u));
											}
											break t;
										}
								}
								X = 0, e0 = null, xv(e, t, o, 5);
								break;
							case 6:
								X = 0, e0 = null, xv(e, t, o, 6);
								break;
							case 8:
								lv(), a0 = 6;
								break e;
							default: throw Error(i(462));
						}
					}
					vv();
					break;
				} catch (t) {
					dv(e, t);
				}
			while (1);
			return pl = fl = null, k.H = r, k.A = a, K = n, J === null ? (q = null, Y = 0, bs(), a0) : 0;
		}(e, t) : gv(e, t, !0), o = r;
		do {
			if (a === 0) {
				n0 && !r && sv(e, t, 0, !1);
				break;
			}
			if (n = e.current.alternate, o && !ov(n)) a = gv(e, t, !1), o = !1;
			else {
				if (a === 2) {
					if (o = t, e.errorRecoveryDisabledLanes & o) var s = 0;
					else s = e.pendingLanes & -536870913, s = s === 0 ? s & 536870912 ? 536870912 : 0 : s;
					if (s !== 0) {
						t = s;
						e: {
							var c = e;
							a = d0;
							var l = c.current.memoizedState.isDehydrated;
							if (l && (uv(c, s).flags |= 256), (s = gv(c, s, !1)) !== 2) {
								if (r0 && !l) {
									c.errorRecoveryDisabledLanes |= o, s0 |= o, a = 4;
									break e;
								}
								o = f0, f0 = a, o !== null && (f0 === null ? f0 = o : f0.push.apply(f0, o));
							}
							a = s;
						}
						if (o = !1, a !== 2) continue;
					}
				}
				if (a === 1) {
					uv(e, 0), sv(e, t, 0, !0);
					break;
				}
				e: {
					switch (r = e, o = a) {
						case 0:
						case 1: throw Error(i(345));
						case 4: if ((t & 4194048) !== t) break;
						case 6:
							sv(r, t, l0, !t0);
							break e;
						case 2:
							f0 = null;
							break;
						case 3:
						case 5: break;
						default: throw Error(i(329));
					}
					if ((t & 62914560) === t && (a = m0 + 300 - nt(), 10 < a)) {
						if (sv(r, t, l0, !t0), xt(r, 0, !0) !== 0) break e;
						S0 = t, r.timeoutHandle = t4(av.bind(null, r, n, f0, _0, p0, t, l0, s0, u0, t0, o, "Throttled", -0, 0), a);
						break e;
					}
					av(r, n, f0, _0, p0, t, l0, s0, u0, t0, o, null, -0, 0);
				}
				break;
			}
		} while (1);
		gy(e);
	}
	function av(e, t, n, r, i, a, o, s, c, l, u, d, f, p) {
		if (e.timeoutHandle = -1, (d = t.subtreeFlags) & 8192 || (d & 16785408) == 16785408) {
			d = {
				stylesheets: null,
				count: 0,
				imgCount: 0,
				imgBytes: 0,
				suspenseyImages: [],
				waitingForImages: !0,
				waitingForViewTransition: !1,
				unsuspend: I
			}, y1(t, a, d);
			var m = (a & 62914560) === a ? m0 - nt() : (a & 4194048) === a ? h0 - nt() : 0;
			if ((m = function(e, t) {
				return e.stylesheets && e.count === 0 && b3(e, e.stylesheets), 0 < e.count || 0 < e.imgCount ? function(n) {
					var r = setTimeout(function() {
						if (e.stylesheets && b3(e, e.stylesheets), e.unsuspend) {
							var t = e.unsuspend;
							e.unsuspend = null, t();
						}
					}, 6e4 + t);
					0 < e.imgBytes && _3 === 0 && (_3 = 62500 * function() {
						if (typeof performance.getEntriesByType == "function") {
							for (var e = 0, t = 0, n = performance.getEntriesByType("resource"), r = 0; r < n.length; r++) {
								var i = n[r], a = i.transferSize, o = i.initiatorType, s = i.duration;
								if (a && s && b2(o)) {
									for (o = 0, s = i.responseEnd, r += 1; r < n.length; r++) {
										var c = n[r], l = c.startTime;
										if (l > s) break;
										var u = c.transferSize, d = c.initiatorType;
										u && b2(d) && (c = c.responseEnd, o += u * (c < s ? 1 : (s - l) / (c - l)));
									}
									if (--r, t += 8 * (a + o) / (i.duration / 1e3), e++, 10 < e) break;
								}
							}
							if (0 < e) return t / e / 1e6;
						}
						return navigator.connection && typeof (e = navigator.connection.downlink) == "number" ? e : 5;
					}());
					var i = setTimeout(function() {
						if (e.waitingForImages = !1, e.count === 0 && (e.stylesheets && b3(e, e.stylesheets), e.unsuspend)) {
							var t = e.unsuspend;
							e.unsuspend = null, t();
						}
					}, (e.imgBytes > _3 ? 50 : 800) + t);
					return e.unsuspend = n, function() {
						e.unsuspend = null, clearTimeout(r), clearTimeout(i);
					};
				} : null;
			}(d, m)) !== null) {
				S0 = a, e.cancelPendingCommit = m(wv.bind(null, e, t, a, n, r, i, o, s, c, u, d, null, f, p)), sv(e, a, o, !l);
				return;
			}
		}
		wv(e, t, a, n, r, i, o, s, c);
	}
	function ov(e) {
		for (var t = e;;) {
			var n = t.tag;
			if ((n === 0 || n === 11 || n === 15) && t.flags & 16384 && (n = t.updateQueue) !== null && (n = n.stores) !== null) for (var r = 0; r < n.length; r++) {
				var i = n[r], a = i.getSnapshot;
				i = i.value;
				try {
					if (!go(a(), i)) return !1;
				} catch {
					return !1;
				}
			}
			if (n = t.child, t.subtreeFlags & 16384 && n !== null) n.return = t, t = n;
			else {
				if (t === e) break;
				for (; t.sibling === null;) {
					if (t.return === null || t.return === e) return !0;
					t = t.return;
				}
				t.sibling.return = t.return, t = t.sibling;
			}
		}
		return !0;
	}
	function sv(e, t, n, r) {
		t &= ~c0, t &= ~s0, e.suspendedLanes |= t, e.pingedLanes &= ~t, r && (e.warmLanes |= t), r = e.expirationTimes;
		for (var i = t; 0 < i;) {
			var a = 31 - mt(i), o = 1 << a;
			r[a] = -1, i &= ~o;
		}
		n !== 0 && en(e, n, t);
	}
	function cv() {
		return K & 6 ? !0 : (_y(0, !1), !1);
	}
	function lv() {
		if (J !== null) {
			if (X === 0) var e = J.return;
			else e = J, pl = fl = null, xf(e), Cu = null, wu = 0, e = J;
			for (; e !== null;) t_(e.alternate, e), e = e.return;
			J = null;
		}
	}
	function uv(e, t) {
		var n = e.timeoutHandle;
		n !== -1 && (e.timeoutHandle = -1, n4(n)), (n = e.cancelPendingCommit) !== null && (e.cancelPendingCommit = null, n()), S0 = 0, lv(), q = e, J = n = rc(e.current, null), Y = t, X = 0, e0 = null, t0 = !1, n0 = St(e, t), r0 = !1, u0 = l0 = c0 = s0 = o0 = a0 = 0, f0 = d0 = null, p0 = !1, t & 8 && (t |= t & 32);
		var r = e.entangledLanes;
		if (r !== 0) for (e = e.entanglements, r &= t; 0 < r;) {
			var i = 31 - mt(r), a = 1 << i;
			t |= e[i], r &= ~a;
		}
		return i0 = t, bs(), n;
	}
	function dv(e, t) {
		B = null, k.H = th, t === mu || t === gu ? (t = xu(), X = 3) : t === hu ? (t = xu(), X = 4) : X = t === yh ? 8 : typeof t == "object" && t && typeof t.then == "function" ? 6 : 1, e0 = t, J === null && (a0 = 1, ph(e, dc(t, e.current)));
	}
	function fv() {
		var e = xd.current;
		return e === null ? !0 : (Y & 4194048) === Y ? Sd === null : (Y & 62914560) === Y || Y & 536870912 ? e === Sd : !1;
	}
	function pv() {
		var e = k.H;
		return k.H = th, e === null ? th : e;
	}
	function mv() {
		var e = k.A;
		return k.A = T1, e;
	}
	function hv() {
		a0 = 4, t0 || (Y & 4194048) !== Y && xd.current !== null || (n0 = !0), !(o0 & 0x7ffffff) && !(s0 & 0x7ffffff) || q === null || sv(q, Y, l0, !1);
	}
	function gv(e, t, n) {
		var r = K;
		K |= 2;
		var i = pv(), a = mv();
		(q !== e || Y !== t) && (_0 = null, uv(e, t)), t = !1;
		var o = a0;
		e: do
			try {
				if (X !== 0 && J !== null) {
					var s = J, c = e0;
					switch (X) {
						case 8:
							lv(), o = 6;
							break e;
						case 3:
						case 2:
						case 9:
						case 6:
							xd.current === null && (t = !0);
							var l = X;
							if (X = 0, e0 = null, xv(e, s, c, l), n && n0) {
								o = 0;
								break e;
							}
							break;
						default: l = X, X = 0, e0 = null, xv(e, s, c, l);
					}
				}
				_v(), o = a0;
				break;
			} catch (t) {
				dv(e, t);
			}
		while (1);
		return t && e.shellSuspendCounter++, pl = fl = null, K = r, k.H = i, k.A = a, J === null && (q = null, Y = 0, bs()), o;
	}
	function _v() {
		for (; J !== null;) yv(J);
	}
	function vv() {
		for (; J !== null && !et();) yv(J);
	}
	function yv(e) {
		var t = bg(e.alternate, e, i0);
		e.memoizedProps = e.pendingProps, t === null ? Sv(e) : J = t;
	}
	function bv(e) {
		var t = e, n = t.alternate;
		switch (t.tag) {
			case 15:
			case 0:
				t = ag(n, t, t.pendingProps, t.type, void 0, Y);
				break;
			case 11:
				t = ag(n, t, t.pendingProps, t.type.render, t.ref, Y);
				break;
			case 5: xf(t);
			default: t_(n, t), t = J = ic(t, i0), t = bg(n, t, i0);
		}
		e.memoizedProps = e.pendingProps, t === null ? Sv(e) : J = t;
	}
	function xv(e, t, n, r) {
		pl = fl = null, xf(t), Cu = null, wu = 0;
		var i = t.return;
		try {
			if (vh(e, i, t, n, Y)) {
				a0 = 1, ph(e, dc(n, e.current)), J = null;
				return;
			}
		} catch (t) {
			if (i !== null) throw J = i, t;
			a0 = 1, ph(e, dc(n, e.current)), J = null;
			return;
		}
		t.flags & 32768 ? (R || r === 1 ? e = !0 : n0 || Y & 536870912 ? e = !1 : (t0 = e = !0, (r === 2 || r === 9 || r === 3 || r === 6) && (r = xd.current) !== null && r.tag === 13 && (r.flags |= 16384)), Cv(t, e)) : Sv(t);
	}
	function Sv(e) {
		var t = e;
		do {
			if (t.flags & 32768) {
				Cv(t, t0);
				return;
			}
			e = t.return;
			var n = Eg(t.alternate, t, i0);
			if (n !== null) {
				J = n;
				return;
			}
			if ((t = t.sibling) !== null) {
				J = t;
				return;
			}
			J = t = e;
		} while (t !== null);
		a0 === 0 && (a0 = 5);
	}
	function Cv(e, t) {
		do {
			var n = e_(e.alternate, e);
			if (n !== null) {
				n.flags &= 32767, J = n;
				return;
			}
			if ((n = e.return) !== null && (n.flags |= 32768, n.subtreeFlags = 0, n.deletions = null), !t && (e = e.sibling) !== null) {
				J = e;
				return;
			}
			J = e = n;
		} while (e !== null);
		a0 = 6, J = null;
	}
	function wv(e, t, n, r, a, o, s, c, l) {
		e.cancelPendingCommit = null;
		do
			ny();
		while (y0 !== 0);
		if (K & 6) throw Error(i(327));
		if (t !== null) {
			if (t === e.current) throw Error(i(177));
			if (o = t.lanes | t.childLanes, o |= ys, function(e, t, n, r, i, a) {
				var o = e.pendingLanes;
				e.pendingLanes = n, e.suspendedLanes = 0, e.pingedLanes = 0, e.warmLanes = 0, e.expiredLanes &= n, e.entangledLanes &= n, e.errorRecoveryDisabledLanes &= n, e.shellSuspendCounter = 0;
				var s = e.entanglements, c = e.expirationTimes, l = e.hiddenUpdates;
				for (n = o & ~n; 0 < n;) {
					var u = 31 - mt(n), d = 1 << u;
					s[u] = 0, c[u] = -1;
					var f = l[u];
					if (f !== null) for (l[u] = null, u = 0; u < f.length; u++) {
						var p = f[u];
						p !== null && (p.lane &= -536870913);
					}
					n &= ~d;
				}
				r !== 0 && en(e, r, 0), a !== 0 && i === 0 && e.tag !== 0 && (e.suspendedLanes |= a & ~(o & ~t));
			}(e, n, o, s, c, l), e === q && (J = q = null, Y = 0), x0 = t, b0 = e, S0 = n, C0 = o, w0 = a, T0 = r, t.subtreeFlags & 10256 || t.flags & 10256 ? (e.callbackNode = null, e.callbackPriority = 0, function(e, t) {
				return Te(e, t);
			}(ot, function() {
				return ry(), null;
			})) : (e.callbackNode = null, e.callbackPriority = 0), r = !!(t.flags & 13878), t.subtreeFlags & 13878 || r) {
				r = k.T, k.T = null, a = A.p, A.p = 2, s = K, K |= 4;
				try {
					b_(e, t, n);
				} finally {
					K = s, A.p = a, k.T = r;
				}
			}
			y0 = 1, Tv(), Ev(), ey();
		}
	}
	function Tv() {
		if (y0 === 1) {
			y0 = 0;
			var e = b0, t = x0, n = !!(t.flags & 13878);
			if (t.subtreeFlags & 13878 || n) {
				n = k.T, k.T = null;
				var r = A.p;
				A.p = 2;
				var i = K;
				K |= 4;
				try {
					a1(t, e);
					var a = S2, o = xo(e.containerInfo), s = a.focusedElem, c = a.selectionRange;
					if (o !== s && s && s.ownerDocument && bo(s.ownerDocument.documentElement, s)) {
						if (c !== null && So(s)) {
							var l = c.start, u = c.end;
							if (u === void 0 && (u = l), "selectionStart" in s) s.selectionStart = l, s.selectionEnd = Math.min(u, s.value.length);
							else {
								var d = s.ownerDocument || document, f = d && d.defaultView || window;
								if (f.getSelection) {
									var p = f.getSelection(), m = s.textContent.length, h = Math.min(c.start, m), g = c.end === void 0 ? h : Math.min(c.end, m);
									!p.extend && h > g && (o = g, g = h, h = o);
									var _ = yo(s, h), v = yo(s, g);
									if (_ && v && (p.rangeCount !== 1 || p.anchorNode !== _.node || p.anchorOffset !== _.offset || p.focusNode !== v.node || p.focusOffset !== v.offset)) {
										var y = d.createRange();
										y.setStart(_.node, _.offset), p.removeAllRanges(), h > g ? (p.addRange(y), p.extend(v.node, v.offset)) : (y.setEnd(v.node, v.offset), p.addRange(y));
									}
								}
							}
						}
						for (d = [], p = s; p = p.parentNode;) p.nodeType === 1 && d.push({
							element: p,
							left: p.scrollLeft,
							top: p.scrollTop
						});
						for (typeof s.focus == "function" && s.focus(), s = 0; s < d.length; s++) {
							var b = d[s];
							b.element.scrollLeft = b.left, b.element.scrollTop = b.top;
						}
					}
					n6 = !!x2, S2 = x2 = null;
				} finally {
					K = i, A.p = r, k.T = n;
				}
			}
			e.current = t, y0 = 2;
		}
	}
	function Ev() {
		if (y0 === 2) {
			y0 = 0;
			var e = b0, t = x0, n = !!(t.flags & 8772);
			if (t.subtreeFlags & 8772 || n) {
				n = k.T, k.T = null;
				var r = A.p;
				A.p = 2;
				var i = K;
				K |= 4;
				try {
					x_(e, t.alternate, t);
				} finally {
					K = i, A.p = r, k.T = n;
				}
			}
			y0 = 3;
		}
	}
	function ey() {
		if (y0 === 4 || y0 === 3) {
			y0 = 0, tt();
			var e = b0, t = x0, n = S0, r = T0;
			t.subtreeFlags & 10256 || t.flags & 10256 ? y0 = 5 : (y0 = 0, x0 = b0 = null, ty(e, e.pendingLanes));
			var i = e.pendingLanes;
			if (i === 0 && (v0 = null), an(n), t = t.stateNode, ft && typeof ft.onCommitFiberRoot == "function") try {
				ft.onCommitFiberRoot(dt, t, void 0, (t.current.flags & 128) == 128);
			} catch {}
			if (r !== null) {
				t = k.T, i = A.p, A.p = 2, k.T = null;
				try {
					for (var a = e.onRecoverableError, o = 0; o < r.length; o++) {
						var s = r[o];
						a(s.value, { componentStack: s.stack });
					}
				} finally {
					k.T = t, A.p = i;
				}
			}
			S0 & 3 && ny(), gy(e), i = e.pendingLanes, n & 261930 && i & 42 ? e === ev ? E0++ : (E0 = 0, ev = e) : E0 = 0, _y(0, !1);
		}
	}
	function ty(e, t) {
		(e.pooledCacheLanes &= t) === 0 && (t = e.pooledCache) != null && (e.pooledCache = null, nu(t));
	}
	function ny() {
		return Tv(), Ev(), ey(), ry();
	}
	function ry() {
		if (y0 !== 5) return !1;
		var e = b0, t = C0;
		C0 = 0;
		var n = an(S0), r = k.T, a = A.p;
		try {
			A.p = 32 > n ? 32 : n, k.T = null, n = w0, w0 = null;
			var o = b0, s = S0;
			if (y0 = 0, x0 = b0 = null, S0 = 0, K & 6) throw Error(i(331));
			var c = K;
			if (K |= 4, S1(o.current), m1(o, o.current, s, n), K = c, _y(0, !1), ft && typeof ft.onPostCommitFiberRoot == "function") try {
				ft.onPostCommitFiberRoot(dt, o);
			} catch {}
			return !0;
		} finally {
			A.p = a, k.T = r, ty(e, t);
		}
	}
	function iy(e, t, n) {
		t = dc(n, t), t = hh(e.stateNode, t, 2), (e = cd(e, t, 2)) !== null && (Et(e, 2), gy(e));
	}
	function Z(e, t, n) {
		if (e.tag === 3) iy(e, e, n);
		else for (; t !== null;) {
			if (t.tag === 3) {
				iy(t, e, n);
				break;
			}
			if (t.tag === 1) {
				var r = t.stateNode;
				if (typeof t.type.getDerivedStateFromError == "function" || typeof r.componentDidCatch == "function" && (v0 === null || !v0.has(r))) {
					e = dc(n, e), n = gh(2), (r = cd(t, n, 2)) !== null && (_h(n, r, t, e), Et(r, 2), gy(r));
					break;
				}
			}
			t = t.return;
		}
	}
	function ay(e, t, n) {
		var r = e.pingCache;
		if (r === null) {
			r = e.pingCache = new E1();
			var i = /* @__PURE__ */ new Set();
			r.set(t, i);
		} else (i = r.get(t)) === void 0 && (i = /* @__PURE__ */ new Set(), r.set(t, i));
		i.has(n) || (r0 = !0, i.add(n), e = oy.bind(null, e, t, n), t.then(e, e));
	}
	function oy(e, t, n) {
		var r = e.pingCache;
		r !== null && r.delete(t), e.pingedLanes |= e.suspendedLanes & n, e.warmLanes &= ~n, q === e && (Y & n) === n && (a0 === 4 || a0 === 3 && (Y & 62914560) === Y && 300 > nt() - m0 ? !(K & 2) && uv(e, 0) : c0 |= n, u0 === Y && (u0 = 0)), gy(e);
	}
	function sy(e, t) {
		t === 0 && (t = wt()), (e = Cs(e, t)) !== null && (Et(e, t), gy(e));
	}
	function cy(e) {
		var t = e.memoizedState, n = 0;
		t !== null && (n = t.retryLane), sy(e, n);
	}
	function ly(e, t) {
		var n = 0;
		switch (e.tag) {
			case 31:
			case 13:
				var r = e.stateNode, a = e.memoizedState;
				a !== null && (n = a.retryLane);
				break;
			case 19:
				r = e.stateNode;
				break;
			case 22:
				r = e.stateNode._retryCache;
				break;
			default: throw Error(i(314));
		}
		r !== null && r.delete(t), sy(e, n);
	}
	var uy = null, dy = null, fy = !1, py = !1, my = !1, hy = 0;
	function gy(e) {
		e !== dy && e.next === null && (dy === null ? uy = dy = e : dy = dy.next = e), py = !0, fy || (fy = !0, i4(function() {
			K & 6 ? Te(it, vy) : yy();
		}));
	}
	function _y(e, t) {
		if (!my && py) {
			my = !0;
			do
				for (var n = !1, r = uy; r !== null;) {
					if (!t) {
						if (e !== 0) {
							var i = r.pendingLanes;
							if (i === 0) var a = 0;
							else {
								var o = r.suspendedLanes, s = r.pingedLanes;
								a = (1 << 31 - mt(42 | e) + 1) - 1, a &= i & ~(o & ~s), a = a & 0xc000095 ? a & 0xc000095 | 1 : a ? a | 2 : 0;
							}
							a !== 0 && (n = !0, Sy(r, a));
						} else a = Y, !((a = xt(r, r === q ? a : 0, r.cancelPendingCommit !== null || r.timeoutHandle !== -1)) & 3) || St(r, a) || (n = !0, Sy(r, a));
					}
					r = r.next;
				}
			while (n);
			my = !1;
		}
	}
	function vy() {
		yy();
	}
	function yy() {
		py = fy = !1;
		var e = 0;
		hy !== 0 && function() {
			var e = window.event;
			return e && e.type === "popstate" ? e !== e4 && (e4 = e, !0) : (e4 = null, !1);
		}() && (e = hy);
		for (var t = nt(), n = null, r = uy; r !== null;) {
			var i = r.next, a = by(r, t);
			a === 0 ? (r.next = null, n === null ? uy = i : n.next = i, i === null && (dy = n)) : (n = r, (e !== 0 || a & 3) && (py = !0)), r = i;
		}
		y0 !== 0 && y0 !== 5 || _y(e, !1), hy !== 0 && (hy = 0);
	}
	function by(e, t) {
		for (var n = e.suspendedLanes, r = e.pingedLanes, i = e.expirationTimes, a = e.pendingLanes & -62914561; 0 < a;) {
			var o = 31 - mt(a), s = 1 << o, c = i[o];
			c === -1 ? ((s & n) === 0 || (s & r) !== 0) && (i[o] = Ct(s, t)) : c <= t && (e.expiredLanes |= s), a &= ~s;
		}
		if (t = q, n = Y, n = xt(e, e === t ? n : 0, e.cancelPendingCommit !== null || e.timeoutHandle !== -1), r = e.callbackNode, n === 0 || e === t && (X === 2 || X === 9) || e.cancelPendingCommit !== null) return r !== null && r !== null && Ee(r), e.callbackNode = null, e.callbackPriority = 0;
		if (!(n & 3) || St(e, n)) {
			if ((t = n & -n) === e.callbackPriority) return t;
			switch (r !== null && Ee(r), an(n)) {
				case 2:
				case 8:
					n = at;
					break;
				case 32:
					n = ot;
					break;
				case 268435456:
					n = ct;
					break;
				default: n = ot;
			}
			return r = xy.bind(null, e), n = Te(n, r), e.callbackPriority = t, e.callbackNode = n, t;
		}
		return r !== null && r !== null && Ee(r), e.callbackPriority = 2, e.callbackNode = null, 2;
	}
	function xy(e, t) {
		if (y0 !== 0 && y0 !== 5) return e.callbackNode = null, e.callbackPriority = 0, null;
		var n = e.callbackNode;
		if (ny() && e.callbackNode !== n) return null;
		var r = Y;
		return (r = xt(e, e === q ? r : 0, e.cancelPendingCommit !== null || e.timeoutHandle !== -1)) === 0 ? null : (iv(e, r, t), by(e, nt()), e.callbackNode != null && e.callbackNode === n ? xy.bind(null, e) : null);
	}
	function Sy(e, t) {
		if (ny()) return null;
		iv(e, t, !0);
	}
	function Cy() {
		if (hy === 0) {
			var e = au;
			e === 0 && (e = _t, !((_t <<= 1) & 261888) && (_t = 256)), hy = e;
		}
		return hy;
	}
	function wy(e) {
		return e == null || typeof e == "symbol" || typeof e == "boolean" ? null : typeof e == "function" ? e : Cr("" + e);
	}
	function Ty(e, t) {
		var n = t.ownerDocument.createElement("input");
		return n.name = t.name, n.value = t.value, e.id && n.setAttribute("form", e.id), t.parentNode.insertBefore(n, t), e = new FormData(e), n.parentNode.removeChild(n), e;
	}
	for (var Ey = 0; Ey < ms.length; Ey++) {
		var e2 = ms[Ey];
		hs(e2.toLowerCase(), "on" + (e2[0].toUpperCase() + e2.slice(1)));
	}
	hs(os, "onAnimationEnd"), hs(ss, "onAnimationIteration"), hs(cs, "onAnimationStart"), hs("dblclick", "onDoubleClick"), hs("focusin", "onFocus"), hs("focusout", "onBlur"), hs(ls, "onTransitionRun"), hs(us, "onTransitionStart"), hs(ds, "onTransitionCancel"), hs(fs, "onTransitionEnd"), wn("onMouseEnter", ["mouseout", "mouseover"]), wn("onMouseLeave", ["mouseout", "mouseover"]), wn("onPointerEnter", ["pointerout", "pointerover"]), wn("onPointerLeave", ["pointerout", "pointerover"]), Cn("onChange", "change click focusin focusout input keydown keyup selectionchange".split(" ")), Cn("onSelect", "focusout contextmenu dragend focusin keydown keyup mousedown mouseup selectionchange".split(" ")), Cn("onBeforeInput", [
		"compositionend",
		"keypress",
		"textInput",
		"paste"
	]), Cn("onCompositionEnd", "compositionend focusout keydown keypress keyup mousedown".split(" ")), Cn("onCompositionStart", "compositionstart focusout keydown keypress keyup mousedown".split(" ")), Cn("onCompositionUpdate", "compositionupdate focusout keydown keypress keyup mousedown".split(" "));
	var t2 = "abort canplay canplaythrough durationchange emptied encrypted ended error loadeddata loadedmetadata loadstart pause play playing progress ratechange resize seeked seeking stalled suspend timeupdate volumechange waiting".split(" "), n2 = new Set("beforetoggle cancel close invalid load scroll scrollend toggle".split(" ").concat(t2));
	function r2(e, t) {
		t = !!(t & 4);
		for (var n = 0; n < e.length; n++) {
			var r = e[n], i = r.event;
			r = r.listeners;
			e: {
				var a = void 0;
				if (t) for (var o = r.length - 1; 0 <= o; o--) {
					var s = r[o], c = s.instance, l = s.currentTarget;
					if (s = s.listener, c !== a && i.isPropagationStopped()) break e;
					a = s, i.currentTarget = l;
					try {
						a(i);
					} catch (e) {
						gs(e);
					}
					i.currentTarget = null, a = c;
				}
				else for (o = 0; o < r.length; o++) {
					if (s = r[o], c = s.instance, l = s.currentTarget, s = s.listener, c !== a && i.isPropagationStopped()) break e;
					a = s, i.currentTarget = l;
					try {
						a(i);
					} catch (e) {
						gs(e);
					}
					i.currentTarget = null, a = c;
				}
			}
		}
	}
	function Q(e, t) {
		var n = t[dn];
		n === void 0 && (n = t[dn] = /* @__PURE__ */ new Set());
		var r = e + "__bubble";
		n.has(r) || (s2(t, e, 2, !1), n.add(r));
	}
	function i2(e, t, n) {
		var r = 0;
		t && (r |= 4), s2(n, e, r, t);
	}
	var a2 = "_reactListening" + Math.random().toString(36).slice(2);
	function o2(e) {
		if (!e[a2]) {
			e[a2] = !0, P.forEach(function(t) {
				t !== "selectionchange" && (n2.has(t) || i2(t, !1, e), i2(t, !0, e));
			});
			var t = e.nodeType === 9 ? e : e.ownerDocument;
			t === null || t[a2] || (t[a2] = !0, i2("selectionchange", !1, t));
		}
	}
	function s2(e, t, n, r) {
		switch (l6(t)) {
			case 2:
				var i = r6;
				break;
			case 8:
				i = i6;
				break;
			default: i = a6;
		}
		n = i.bind(null, t, n, e), i = void 0, !oi || t !== "touchstart" && t !== "touchmove" && t !== "wheel" || (i = !0), r ? i === void 0 ? e.addEventListener(t, n, !0) : e.addEventListener(t, n, {
			capture: !0,
			passive: i
		}) : i === void 0 ? e.addEventListener(t, n, !1) : e.addEventListener(t, n, { passive: i });
	}
	function c2(e, t, n, r, i) {
		var o = r;
		if (!(t & 1) && !(t & 2) && r !== null) e: for (;;) {
			if (r === null) return;
			var s = r.tag;
			if (s === 3 || s === 4) {
				var c = r.stateNode.containerInfo;
				if (c === i) break;
				if (s === 4) for (s = r.return; s !== null;) {
					var l = s.tag;
					if ((l === 3 || l === 4) && s.stateNode.containerInfo === i) return;
					s = s.return;
				}
				for (; c !== null;) {
					if ((s = _n(c)) === null) return;
					if ((l = s.tag) === 5 || l === 6 || l === 26 || l === 27) {
						r = o = s;
						continue e;
					}
					c = c.parentNode;
				}
			}
			r = r.return;
		}
		ri(function() {
			var r = o, i = Tr(n), s = [];
			e: {
				var c = ps.get(e);
				if (c !== void 0) {
					var l = _i, u = e;
					switch (e) {
						case "keypress": if (fi(n) === 0) break e;
						case "keydown":
						case "keyup":
							l = ca;
							break;
						case "focusin":
							u = "focus", l = Ei;
							break;
						case "focusout":
							u = "blur", l = Ei;
							break;
						case "beforeblur":
						case "afterblur":
							l = Ei;
							break;
						case "click": if (n.button === 2) break e;
						case "auxclick":
						case "dblclick":
						case "mousedown":
						case "mousemove":
						case "mouseup":
						case "mouseout":
						case "mouseover":
						case "contextmenu":
							l = wi;
							break;
						case "drag":
						case "dragend":
						case "dragenter":
						case "dragexit":
						case "dragleave":
						case "dragover":
						case "dragstart":
						case "drop":
							l = Ti;
							break;
						case "touchcancel":
						case "touchend":
						case "touchmove":
						case "touchstart":
							l = ua;
							break;
						case os:
						case ss:
						case cs:
							l = ea;
							break;
						case fs:
							l = da;
							break;
						case "scroll":
						case "scrollend":
							l = yi;
							break;
						case "wheel":
							l = fa;
							break;
						case "copy":
						case "cut":
						case "paste":
							l = ta;
							break;
						case "gotpointercapture":
						case "lostpointercapture":
						case "pointercancel":
						case "pointerdown":
						case "pointermove":
						case "pointerout":
						case "pointerover":
						case "pointerup":
							l = la;
							break;
						case "toggle":
						case "beforetoggle": l = pa;
					}
					var d = !!(t & 4), f = !d && (e === "scroll" || e === "scrollend"), p = d ? c === null ? null : c + "Capture" : c;
					d = [];
					for (var m = r, h; m !== null;) {
						var g = m;
						if (h = g.stateNode, (g = g.tag) !== 5 && g !== 26 && g !== 27 || h === null || p === null || (g = ii(m, p)) != null && d.push(l2(m, g, h)), f) break;
						m = m.return;
					}
					0 < d.length && (c = new l(c, u, null, n, i), s.push({
						event: c,
						listeners: d
					}));
				}
			}
			if (!(t & 7)) {
				e: {
					if (c = e === "mouseover" || e === "pointerover", l = e === "mouseout" || e === "pointerout", c && n !== wr && (u = n.relatedTarget || n.fromElement) && (_n(u) || u[un])) break e;
					if ((l || c) && (c = i.window === i ? i : (c = i.ownerDocument) ? c.defaultView || c.parentWindow : window, l ? (u = n.relatedTarget || n.toElement, l = r, (u = u ? _n(u) : null) !== null && (f = a(u), d = u.tag, u !== f || d !== 5 && d !== 27 && d !== 6) && (u = null)) : (l = null, u = r), l !== u)) {
						if (d = wi, g = "onMouseLeave", p = "onMouseEnter", m = "mouse", (e === "pointerout" || e === "pointerover") && (d = la, g = "onPointerLeave", p = "onPointerEnter", m = "pointer"), f = l == null ? c : yn(l), h = u == null ? c : yn(u), c = new d(g, m + "leave", l, n, i), c.target = f, c.relatedTarget = h, g = null, _n(i) === r && (d = new d(p, m + "enter", u, n, i), d.target = h, d.relatedTarget = f, g = d), f = g, l && u) t: {
							for (d = d2, p = l, m = u, h = 0, g = p; g; g = d(g)) h++;
							g = 0;
							for (var _ = m; _; _ = d(_)) g++;
							for (; 0 < h - g;) p = d(p), h--;
							for (; 0 < g - h;) m = d(m), g--;
							for (; h--;) {
								if (p === m || m !== null && p === m.alternate) {
									d = p;
									break t;
								}
								p = d(p), m = d(m);
							}
							d = null;
						}
						else d = null;
						l !== null && f2(s, c, l, d, !1), u !== null && f !== null && f2(s, f, u, d, !0);
					}
				}
				e: {
					if (c = r ? yn(r) : window, (l = c.nodeName && c.nodeName.toLowerCase()) === "select" || l === "input" && c.type === "file") var v = io;
					else if (Ta(c)) {
						if (ao) v = ho;
						else {
							v = po;
							var y = fo;
						}
					} else !(l = c.nodeName) || l.toLowerCase() !== "input" || c.type !== "checkbox" && c.type !== "radio" ? r && br(r.elementType) && (v = io) : v = mo;
					if (v &&= v(e, r)) {
						Ea(s, v, n, i);
						break e;
					}
					y && y(e, c, r), e === "focusout" && r && c.type === "number" && r.memoizedProps.value != null && pr(c, "number", c.value);
				}
				switch (y = r ? yn(r) : window, e) {
					case "focusin":
						(Ta(y) || y.contentEditable === "true") && (L = y, wo = r, To = null);
						break;
					case "focusout":
						To = wo = L = null;
						break;
					case "mousedown":
						Eo = !0;
						break;
					case "contextmenu":
					case "mouseup":
					case "dragend":
						Eo = !1, es(s, n, i);
						break;
					case "selectionchange": if (Co) break;
					case "keydown":
					case "keyup": es(s, n, i);
				}
				var b;
				if (ha) e: {
					switch (e) {
						case "compositionstart":
							var x = "onCompositionStart";
							break e;
						case "compositionend":
							x = "onCompositionEnd";
							break e;
						case "compositionupdate":
							x = "onCompositionUpdate";
							break e;
					}
					x = void 0;
				}
				else Ca ? xa(e, n) && (x = "onCompositionEnd") : e === "keydown" && n.keyCode === 229 && (x = "onCompositionStart");
				x && (va && n.locale !== "ko" && (Ca || x !== "onCompositionStart" ? x === "onCompositionEnd" && Ca && (b = di()) : (ci = i, li = "value" in ci ? ci.value : ci.textContent, Ca = !0)), y = u2(r, x), 0 < y.length && (x = new na(x, e, null, n, i), s.push({
					event: x,
					listeners: y
				}), (b || (b = Sa(n)) !== null) && (x.data = b))), (b = _a ? function(e, t) {
					switch (e) {
						case "compositionend": return Sa(t);
						case "keypress": return t.which === 32 ? (ba = !0, ya) : null;
						case "textInput": return (e = t.data) === ya && ba ? null : e;
						default: return null;
					}
				}(e, n) : function(e, t) {
					if (Ca) return e === "compositionend" || !ha && xa(e, t) ? (e = di(), ui = li = ci = null, Ca = !1, e) : null;
					switch (e) {
						case "paste": return null;
						case "keypress":
							if (!(t.ctrlKey || t.altKey || t.metaKey) || t.ctrlKey && t.altKey) {
								if (t.char && 1 < t.char.length) return t.char;
								if (t.which) return String.fromCharCode(t.which);
							}
							return null;
						case "compositionend": return va && t.locale !== "ko" ? null : t.data;
						default: return null;
					}
				}(e, n)) && (x = u2(r, "onBeforeInput"), 0 < x.length && (y = new na("onBeforeInput", "beforeinput", null, n, i), s.push({
					event: y,
					listeners: x
				}), y.data = b)), function(e, t, n, r, i) {
					if (t === "submit" && n && n.stateNode === i) {
						var a = wy((i[ln] || null).action), o = r.submitter;
						o && (t = (t = o[ln] || null) ? wy(t.formAction) : o.getAttribute("formAction")) !== null && (a = t, o = null);
						var s = new _i("action", "action", null, r, i);
						e.push({
							event: s,
							listeners: [{
								instance: null,
								listener: function() {
									if (r.defaultPrevented) {
										if (hy !== 0) {
											var e = o ? Ty(i, o) : new FormData(i);
											mm(n, {
												pending: !0,
												data: e,
												method: i.method,
												action: a
											}, null, e);
										}
									} else typeof a == "function" && (s.preventDefault(), e = o ? Ty(i, o) : new FormData(i), mm(n, {
										pending: !0,
										data: e,
										method: i.method,
										action: a
									}, a, e));
								},
								currentTarget: i
							}]
						});
					}
				}(s, e, r, n, i);
			}
			r2(s, t);
		});
	}
	function l2(e, t, n) {
		return {
			instance: e,
			listener: t,
			currentTarget: n
		};
	}
	function u2(e, t) {
		for (var n = t + "Capture", r = []; e !== null;) {
			var i = e, a = i.stateNode;
			if ((i = i.tag) !== 5 && i !== 26 && i !== 27 || a === null || ((i = ii(e, n)) != null && r.unshift(l2(e, i, a)), (i = ii(e, t)) != null && r.push(l2(e, i, a))), e.tag === 3) return r;
			e = e.return;
		}
		return [];
	}
	function d2(e) {
		if (e === null) return null;
		do
			e = e.return;
		while (e && e.tag !== 5 && e.tag !== 27);
		return e || null;
	}
	function f2(e, t, n, r, i) {
		for (var a = t._reactName, o = []; n !== null && n !== r;) {
			var s = n, c = s.alternate, l = s.stateNode;
			if (s = s.tag, c !== null && c === r) break;
			s !== 5 && s !== 26 && s !== 27 || l === null || (c = l, i ? (l = ii(n, a)) != null && o.unshift(l2(n, l, c)) : i || (l = ii(n, a)) != null && o.push(l2(n, l, c))), n = n.return;
		}
		o.length !== 0 && e.push({
			event: t,
			listeners: o
		});
	}
	var p2 = /\r\n?/g, m2 = /\u0000|\uFFFD/g;
	function h2(e) {
		return (typeof e == "string" ? e : "" + e).replace(p2, "\n").replace(m2, "");
	}
	function g2(e, t) {
		return t = h2(t), h2(e) === t;
	}
	function $(e, t, n, r, a, o) {
		switch (n) {
			case "children":
				typeof r == "string" ? t === "body" || t === "textarea" && r === "" || _r(e, r) : (typeof r == "number" || typeof r == "bigint") && t !== "body" && _r(e, "" + r);
				break;
			case "className":
				nr(e, "class", r);
				break;
			case "tabIndex":
				nr(e, "tabindex", r);
				break;
			case "dir":
			case "role":
			case "viewBox":
			case "width":
			case "height":
				nr(e, n, r);
				break;
			case "style":
				F(e, r, o);
				break;
			case "data": if (t !== "object") {
				nr(e, "data", r);
				break;
			}
			case "src":
			case "href":
				if (r === "" && (t !== "a" || n !== "href") || r == null || typeof r == "function" || typeof r == "symbol" || typeof r == "boolean") {
					e.removeAttribute(n);
					break;
				}
				r = Cr("" + r), e.setAttribute(n, r);
				break;
			case "action":
			case "formAction":
				if (typeof r == "function") {
					e.setAttribute(n, "javascript:throw new Error('A React form was unexpectedly submitted. If you called form.submit() manually, consider using form.requestSubmit() instead. If you\\'re trying to use event.stopPropagation() in a submit event handler, consider also calling event.preventDefault().')");
					break;
				}
				if (typeof o == "function" && (n === "formAction" ? (t !== "input" && $(e, t, "name", a.name, a, null), $(e, t, "formEncType", a.formEncType, a, null), $(e, t, "formMethod", a.formMethod, a, null), $(e, t, "formTarget", a.formTarget, a, null)) : ($(e, t, "encType", a.encType, a, null), $(e, t, "method", a.method, a, null), $(e, t, "target", a.target, a, null))), r == null || typeof r == "symbol" || typeof r == "boolean") {
					e.removeAttribute(n);
					break;
				}
				r = Cr("" + r), e.setAttribute(n, r);
				break;
			case "onClick":
				r != null && (e.onclick = I);
				break;
			case "onScroll":
				r != null && Q("scroll", e);
				break;
			case "onScrollEnd":
				r != null && Q("scrollend", e);
				break;
			case "dangerouslySetInnerHTML":
				if (r != null) {
					if (typeof r != "object" || !("__html" in r)) throw Error(i(61));
					if ((n = r.__html) != null) {
						if (a.children != null) throw Error(i(60));
						e.innerHTML = n;
					}
				}
				break;
			case "multiple":
				e.multiple = r && typeof r != "function" && typeof r != "symbol";
				break;
			case "muted":
				e.muted = r && typeof r != "function" && typeof r != "symbol";
				break;
			case "suppressContentEditableWarning":
			case "suppressHydrationWarning":
			case "defaultValue":
			case "defaultChecked":
			case "innerHTML":
			case "ref":
			case "autoFocus": break;
			case "xlinkHref":
				if (r == null || typeof r == "function" || typeof r == "boolean" || typeof r == "symbol") {
					e.removeAttribute("xlink:href");
					break;
				}
				n = Cr("" + r), e.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", n);
				break;
			case "contentEditable":
			case "spellCheck":
			case "draggable":
			case "value":
			case "autoReverse":
			case "externalResourcesRequired":
			case "focusable":
			case "preserveAlpha":
				r != null && typeof r != "function" && typeof r != "symbol" ? e.setAttribute(n, "" + r) : e.removeAttribute(n);
				break;
			case "inert":
			case "allowFullScreen":
			case "async":
			case "autoPlay":
			case "controls":
			case "default":
			case "defer":
			case "disabled":
			case "disablePictureInPicture":
			case "disableRemotePlayback":
			case "formNoValidate":
			case "hidden":
			case "loop":
			case "noModule":
			case "noValidate":
			case "open":
			case "playsInline":
			case "readOnly":
			case "required":
			case "reversed":
			case "scoped":
			case "seamless":
			case "itemScope":
				r && typeof r != "function" && typeof r != "symbol" ? e.setAttribute(n, "") : e.removeAttribute(n);
				break;
			case "capture":
			case "download":
				!0 === r ? e.setAttribute(n, "") : !1 !== r && r != null && typeof r != "function" && typeof r != "symbol" ? e.setAttribute(n, r) : e.removeAttribute(n);
				break;
			case "cols":
			case "rows":
			case "size":
			case "span":
				r != null && typeof r != "function" && typeof r != "symbol" && !isNaN(r) && 1 <= r ? e.setAttribute(n, r) : e.removeAttribute(n);
				break;
			case "rowSpan":
			case "start":
				r == null || typeof r == "function" || typeof r == "symbol" || isNaN(r) ? e.removeAttribute(n) : e.setAttribute(n, r);
				break;
			case "popover":
				Q("beforetoggle", e), Q("toggle", e), tr(e, "popover", r);
				break;
			case "xlinkActuate":
				rr(e, "http://www.w3.org/1999/xlink", "xlink:actuate", r);
				break;
			case "xlinkArcrole":
				rr(e, "http://www.w3.org/1999/xlink", "xlink:arcrole", r);
				break;
			case "xlinkRole":
				rr(e, "http://www.w3.org/1999/xlink", "xlink:role", r);
				break;
			case "xlinkShow":
				rr(e, "http://www.w3.org/1999/xlink", "xlink:show", r);
				break;
			case "xlinkTitle":
				rr(e, "http://www.w3.org/1999/xlink", "xlink:title", r);
				break;
			case "xlinkType":
				rr(e, "http://www.w3.org/1999/xlink", "xlink:type", r);
				break;
			case "xmlBase":
				rr(e, "http://www.w3.org/XML/1998/namespace", "xml:base", r);
				break;
			case "xmlLang":
				rr(e, "http://www.w3.org/XML/1998/namespace", "xml:lang", r);
				break;
			case "xmlSpace":
				rr(e, "http://www.w3.org/XML/1998/namespace", "xml:space", r);
				break;
			case "is":
				tr(e, "is", r);
				break;
			case "innerText":
			case "textContent": break;
			default: (!(2 < n.length) || n[0] !== "o" && n[0] !== "O" || n[1] !== "n" && n[1] !== "N") && (n = xr.get(n) || n, tr(e, n, r));
		}
	}
	function _2(e, t, n, r, a, o) {
		switch (n) {
			case "style":
				F(e, r, o);
				break;
			case "dangerouslySetInnerHTML":
				if (r != null) {
					if (typeof r != "object" || !("__html" in r)) throw Error(i(61));
					if ((n = r.__html) != null) {
						if (a.children != null) throw Error(i(60));
						e.innerHTML = n;
					}
				}
				break;
			case "children":
				typeof r == "string" ? _r(e, r) : (typeof r == "number" || typeof r == "bigint") && _r(e, "" + r);
				break;
			case "onScroll":
				r != null && Q("scroll", e);
				break;
			case "onScrollEnd":
				r != null && Q("scrollend", e);
				break;
			case "onClick":
				r != null && (e.onclick = I);
				break;
			case "suppressContentEditableWarning":
			case "suppressHydrationWarning":
			case "innerHTML":
			case "ref":
			case "innerText":
			case "textContent": break;
			default: if (!Sn.hasOwnProperty(n)) e: {
				if (n[0] === "o" && n[1] === "n" && (a = n.endsWith("Capture"), t = n.slice(2, a ? n.length - 7 : void 0), o = e[ln] || null, typeof (o = o == null ? null : o[n]) == "function" && e.removeEventListener(t, o, a), typeof r == "function")) {
					typeof o != "function" && o !== null && (n in e ? e[n] = null : e.hasAttribute(n) && e.removeAttribute(n)), e.addEventListener(t, r, a);
					break e;
				}
				n in e ? e[n] = r : !0 === r ? e.setAttribute(n, "") : tr(e, n, r);
			}
		}
	}
	function v2(e, t, n) {
		switch (t) {
			case "div":
			case "span":
			case "svg":
			case "path":
			case "a":
			case "g":
			case "p":
			case "li": break;
			case "img":
				Q("error", e), Q("load", e);
				var r = !1, a = !1, o;
				for (o in n) if (n.hasOwnProperty(o)) {
					var s = n[o];
					if (s != null) switch (o) {
						case "src":
							r = !0;
							break;
						case "srcSet":
							a = !0;
							break;
						case "children":
						case "dangerouslySetInnerHTML": throw Error(i(137, t));
						default: $(e, t, o, s, n, null);
					}
				}
				a && $(e, t, "srcSet", n.srcSet, n, null), r && $(e, t, "src", n.src, n, null);
				return;
			case "input":
				Q("invalid", e);
				var c = o = s = a = null, l = null, u = null;
				for (r in n) if (n.hasOwnProperty(r)) {
					var d = n[r];
					if (d != null) switch (r) {
						case "name":
							a = d;
							break;
						case "type":
							s = d;
							break;
						case "checked":
							l = d;
							break;
						case "defaultChecked":
							u = d;
							break;
						case "value":
							o = d;
							break;
						case "defaultValue":
							c = d;
							break;
						case "children":
						case "dangerouslySetInnerHTML":
							if (d != null) throw Error(i(137, t));
							break;
						default: $(e, t, r, d, n, null);
					}
				}
				fr(e, o, c, l, u, s, a, !1);
				return;
			case "select":
				for (a in Q("invalid", e), r = s = o = null, n) if (n.hasOwnProperty(a) && (c = n[a]) != null) switch (a) {
					case "value":
						o = c;
						break;
					case "defaultValue":
						s = c;
						break;
					case "multiple": r = c;
					default: $(e, t, a, c, n, null);
				}
				t = o, n = s, e.multiple = !!r, t == null ? n != null && mr(e, !!r, n, !0) : mr(e, !!r, t, !1);
				return;
			case "textarea":
				for (s in Q("invalid", e), o = a = r = null, n) if (n.hasOwnProperty(s) && (c = n[s]) != null) switch (s) {
					case "value":
						r = c;
						break;
					case "defaultValue":
						a = c;
						break;
					case "children":
						o = c;
						break;
					case "dangerouslySetInnerHTML":
						if (c != null) throw Error(i(91));
						break;
					default: $(e, t, s, c, n, null);
				}
				gr(e, r, a, o);
				return;
			case "option":
				for (l in n) n.hasOwnProperty(l) && (r = n[l]) != null && (l === "selected" ? e.selected = r && typeof r != "function" && typeof r != "symbol" : $(e, t, l, r, n, null));
				return;
			case "dialog":
				Q("beforetoggle", e), Q("toggle", e), Q("cancel", e), Q("close", e);
				break;
			case "iframe":
			case "object":
				Q("load", e);
				break;
			case "video":
			case "audio":
				for (r = 0; r < t2.length; r++) Q(t2[r], e);
				break;
			case "image":
				Q("error", e), Q("load", e);
				break;
			case "details":
				Q("toggle", e);
				break;
			case "embed":
			case "source":
			case "link": Q("error", e), Q("load", e);
			case "area":
			case "base":
			case "br":
			case "col":
			case "hr":
			case "keygen":
			case "meta":
			case "param":
			case "track":
			case "wbr":
			case "menuitem":
				for (u in n) if (n.hasOwnProperty(u) && (r = n[u]) != null) switch (u) {
					case "children":
					case "dangerouslySetInnerHTML": throw Error(i(137, t));
					default: $(e, t, u, r, n, null);
				}
				return;
			default: if (br(t)) {
				for (d in n) n.hasOwnProperty(d) && (r = n[d]) !== void 0 && _2(e, t, d, r, n, void 0);
				return;
			}
		}
		for (c in n) n.hasOwnProperty(c) && (r = n[c]) != null && $(e, t, c, r, n, null);
	}
	function y2(e, t, n, r) {
		switch (t) {
			case "div":
			case "span":
			case "svg":
			case "path":
			case "a":
			case "g":
			case "p":
			case "li": break;
			case "input":
				var a = null, o = null, s = null, c = null, l = null, u = null, d = null;
				for (m in n) {
					var f = n[m];
					if (n.hasOwnProperty(m) && f != null) switch (m) {
						case "checked":
						case "value": break;
						case "defaultValue": l = f;
						default: r.hasOwnProperty(m) || $(e, t, m, null, r, f);
					}
				}
				for (var p in r) {
					var m = r[p];
					if (f = n[p], r.hasOwnProperty(p) && (m != null || f != null)) switch (p) {
						case "type":
							o = m;
							break;
						case "name":
							a = m;
							break;
						case "checked":
							u = m;
							break;
						case "defaultChecked":
							d = m;
							break;
						case "value":
							s = m;
							break;
						case "defaultValue":
							c = m;
							break;
						case "children":
						case "dangerouslySetInnerHTML":
							if (m != null) throw Error(i(137, t));
							break;
						default: m !== f && $(e, t, p, m, r, f);
					}
				}
				dr(e, s, c, l, u, d, o, a);
				return;
			case "select":
				for (o in m = s = c = p = null, n) if (l = n[o], n.hasOwnProperty(o) && l != null) switch (o) {
					case "value": break;
					case "multiple": m = l;
					default: r.hasOwnProperty(o) || $(e, t, o, null, r, l);
				}
				for (a in r) if (o = r[a], l = n[a], r.hasOwnProperty(a) && (o != null || l != null)) switch (a) {
					case "value":
						p = o;
						break;
					case "defaultValue":
						c = o;
						break;
					case "multiple": s = o;
					default: o !== l && $(e, t, a, o, r, l);
				}
				t = c, n = s, r = m, p == null ? !!r != !!n && (t == null ? mr(e, !!n, n ? [] : "", !1) : mr(e, !!n, t, !0)) : mr(e, !!n, p, !1);
				return;
			case "textarea":
				for (c in m = p = null, n) if (a = n[c], n.hasOwnProperty(c) && a != null && !r.hasOwnProperty(c)) switch (c) {
					case "value":
					case "children": break;
					default: $(e, t, c, null, r, a);
				}
				for (s in r) if (a = r[s], o = n[s], r.hasOwnProperty(s) && (a != null || o != null)) switch (s) {
					case "value":
						p = a;
						break;
					case "defaultValue":
						m = a;
						break;
					case "children": break;
					case "dangerouslySetInnerHTML":
						if (a != null) throw Error(i(91));
						break;
					default: a !== o && $(e, t, s, a, r, o);
				}
				hr(e, p, m);
				return;
			case "option":
				for (var h in n) p = n[h], n.hasOwnProperty(h) && p != null && !r.hasOwnProperty(h) && (h === "selected" ? e.selected = !1 : $(e, t, h, null, r, p));
				for (l in r) p = r[l], m = n[l], r.hasOwnProperty(l) && p !== m && (p != null || m != null) && (l === "selected" ? e.selected = p && typeof p != "function" && typeof p != "symbol" : $(e, t, l, p, r, m));
				return;
			case "img":
			case "link":
			case "area":
			case "base":
			case "br":
			case "col":
			case "embed":
			case "hr":
			case "keygen":
			case "meta":
			case "param":
			case "source":
			case "track":
			case "wbr":
			case "menuitem":
				for (var g in n) p = n[g], n.hasOwnProperty(g) && p != null && !r.hasOwnProperty(g) && $(e, t, g, null, r, p);
				for (u in r) if (p = r[u], m = n[u], r.hasOwnProperty(u) && p !== m && (p != null || m != null)) switch (u) {
					case "children":
					case "dangerouslySetInnerHTML":
						if (p != null) throw Error(i(137, t));
						break;
					default: $(e, t, u, p, r, m);
				}
				return;
			default: if (br(t)) {
				for (var _ in n) p = n[_], n.hasOwnProperty(_) && p !== void 0 && !r.hasOwnProperty(_) && _2(e, t, _, void 0, r, p);
				for (d in r) p = r[d], m = n[d], !r.hasOwnProperty(d) || p === m || p === void 0 && m === void 0 || _2(e, t, d, p, r, m);
				return;
			}
		}
		for (var v in n) p = n[v], n.hasOwnProperty(v) && p != null && !r.hasOwnProperty(v) && $(e, t, v, null, r, p);
		for (f in r) p = r[f], m = n[f], !r.hasOwnProperty(f) || p === m || p == null && m == null || $(e, t, f, p, r, m);
	}
	function b2(e) {
		switch (e) {
			case "css":
			case "script":
			case "font":
			case "img":
			case "image":
			case "input":
			case "link": return !0;
			default: return !1;
		}
	}
	var x2 = null, S2 = null;
	function C2(e) {
		return e.nodeType === 9 ? e : e.ownerDocument;
	}
	function w2(e) {
		switch (e) {
			case "http://www.w3.org/2000/svg": return 1;
			case "http://www.w3.org/1998/Math/MathML": return 2;
			default: return 0;
		}
	}
	function T2(e, t) {
		if (e === 0) switch (t) {
			case "svg": return 1;
			case "math": return 2;
			default: return 0;
		}
		return e === 1 && t === "foreignObject" ? 0 : e;
	}
	function E2(e, t) {
		return e === "textarea" || e === "noscript" || typeof t.children == "string" || typeof t.children == "number" || typeof t.children == "bigint" || typeof t.dangerouslySetInnerHTML == "object" && t.dangerouslySetInnerHTML !== null && t.dangerouslySetInnerHTML.__html != null;
	}
	var e4 = null, t4 = typeof setTimeout == "function" ? setTimeout : void 0, n4 = typeof clearTimeout == "function" ? clearTimeout : void 0, r4 = typeof Promise == "function" ? Promise : void 0, i4 = typeof queueMicrotask == "function" ? queueMicrotask : r4 === void 0 ? t4 : function(e) {
		return r4.resolve(null).then(e).catch(a4);
	};
	function a4(e) {
		setTimeout(function() {
			throw e;
		});
	}
	function o4(e) {
		return e === "head";
	}
	function s4(e, t) {
		var n = t, r = 0;
		do {
			var i = n.nextSibling;
			if (e.removeChild(n), i && i.nodeType === 8) {
				if ((n = i.data) === "/$" || n === "/&") {
					if (r === 0) {
						e.removeChild(i), eb(t);
						return;
					}
					r--;
				} else if (n === "$" || n === "$?" || n === "$~" || n === "$!" || n === "&") r++;
				else if (n === "html") x4(e.ownerDocument.documentElement);
				else if (n === "head") {
					n = e.ownerDocument.head, x4(n);
					for (var a = n.firstChild; a;) {
						var o = a.nextSibling, s = a.nodeName;
						a[hn] || s === "SCRIPT" || s === "STYLE" || s === "LINK" && a.rel.toLowerCase() === "stylesheet" || n.removeChild(a), a = o;
					}
				} else n === "body" && x4(e.ownerDocument.body);
			}
			n = i;
		} while (n);
		eb(t);
	}
	function c4(e, t) {
		var n = e;
		e = 0;
		do {
			var r = n.nextSibling;
			if (n.nodeType === 1 ? t ? (n._stashedDisplay = n.style.display, n.style.display = "none") : (n.style.display = n._stashedDisplay || "", n.getAttribute("style") === "" && n.removeAttribute("style")) : n.nodeType === 3 && (t ? (n._stashedText = n.nodeValue, n.nodeValue = "") : n.nodeValue = n._stashedText || ""), r && r.nodeType === 8) {
				if ((n = r.data) === "/$") {
					if (e === 0) break;
					e--;
				} else n !== "$" && n !== "$?" && n !== "$~" && n !== "$!" || e++;
			}
			n = r;
		} while (n);
	}
	function l4(e) {
		var t = e.firstChild;
		for (t && t.nodeType === 10 && (t = t.nextSibling); t;) {
			var n = t;
			switch (t = t.nextSibling, n.nodeName) {
				case "HTML":
				case "HEAD":
				case "BODY":
					l4(n), gn(n);
					continue;
				case "SCRIPT":
				case "STYLE": continue;
				case "LINK": if (n.rel.toLowerCase() === "stylesheet") continue;
			}
			e.removeChild(n);
		}
	}
	function u4(e, t, n, r) {
		for (; e.nodeType === 1;) {
			var i = n;
			if (e.nodeName.toLowerCase() !== t.toLowerCase()) {
				if (!r && (e.nodeName !== "INPUT" || e.type !== "hidden")) break;
			} else if (!r) {
				if (t === "input" && e.type === "hidden") {
					var a = i.name == null ? null : "" + i.name;
					if (i.type === "hidden" && e.getAttribute("name") === a) return e;
				} else return e;
			} else if (!e[hn]) switch (t) {
				case "meta":
					if (!e.hasAttribute("itemprop")) break;
					return e;
				case "link":
					if ((a = e.getAttribute("rel")) === "stylesheet" && e.hasAttribute("data-precedence") || a !== i.rel || e.getAttribute("href") !== (i.href == null || i.href === "" ? null : i.href) || e.getAttribute("crossorigin") !== (i.crossOrigin == null ? null : i.crossOrigin) || e.getAttribute("title") !== (i.title == null ? null : i.title)) break;
					return e;
				case "style":
					if (e.hasAttribute("data-precedence")) break;
					return e;
				case "script":
					if (((a = e.getAttribute("src")) !== (i.src == null ? null : i.src) || e.getAttribute("type") !== (i.type == null ? null : i.type) || e.getAttribute("crossorigin") !== (i.crossOrigin == null ? null : i.crossOrigin)) && a && e.hasAttribute("async") && !e.hasAttribute("itemprop")) break;
					return e;
				default: return e;
			}
			if ((e = g4(e.nextSibling)) === null) break;
		}
		return null;
	}
	function d4(e, t, n) {
		if (t === "") return null;
		for (; e.nodeType !== 3;) if ((e.nodeType !== 1 || e.nodeName !== "INPUT" || e.type !== "hidden") && !n || (e = g4(e.nextSibling)) === null) return null;
		return e;
	}
	function f4(e, t) {
		for (; e.nodeType !== 8;) if ((e.nodeType !== 1 || e.nodeName !== "INPUT" || e.type !== "hidden") && !t || (e = g4(e.nextSibling)) === null) return null;
		return e;
	}
	function p4(e) {
		return e.data === "$?" || e.data === "$~";
	}
	function m4(e) {
		return e.data === "$!" || e.data === "$?" && e.ownerDocument.readyState !== "loading";
	}
	function h4(e, t) {
		var n = e.ownerDocument;
		if (e.data === "$~") e._reactRetry = t;
		else if (e.data !== "$?" || n.readyState !== "loading") t();
		else {
			var r = function() {
				t(), n.removeEventListener("DOMContentLoaded", r);
			};
			n.addEventListener("DOMContentLoaded", r), e._reactRetry = r;
		}
	}
	function g4(e) {
		for (; e != null; e = e.nextSibling) {
			var t = e.nodeType;
			if (t === 1 || t === 3) break;
			if (t === 8) {
				if ((t = e.data) === "$" || t === "$!" || t === "$?" || t === "$~" || t === "&" || t === "F!" || t === "F") break;
				if (t === "/$" || t === "/&") return null;
			}
		}
		return e;
	}
	var _4 = null;
	function v4(e) {
		e = e.nextSibling;
		for (var t = 0; e;) {
			if (e.nodeType === 8) {
				var n = e.data;
				if (n === "/$" || n === "/&") {
					if (t === 0) return g4(e.nextSibling);
					t--;
				} else n !== "$" && n !== "$!" && n !== "$?" && n !== "$~" && n !== "&" || t++;
			}
			e = e.nextSibling;
		}
		return null;
	}
	function y4(e) {
		e = e.previousSibling;
		for (var t = 0; e;) {
			if (e.nodeType === 8) {
				var n = e.data;
				if (n === "$" || n === "$!" || n === "$?" || n === "$~" || n === "&") {
					if (t === 0) return e;
					t--;
				} else n !== "/$" && n !== "/&" || t++;
			}
			e = e.previousSibling;
		}
		return null;
	}
	function b4(e, t, n) {
		switch (t = C2(n), e) {
			case "html":
				if (!(e = t.documentElement)) throw Error(i(452));
				return e;
			case "head":
				if (!(e = t.head)) throw Error(i(453));
				return e;
			case "body":
				if (!(e = t.body)) throw Error(i(454));
				return e;
			default: throw Error(i(451));
		}
	}
	function x4(e) {
		for (var t = e.attributes; t.length;) e.removeAttributeNode(t[0]);
		gn(e);
	}
	var S4 = /* @__PURE__ */ new Map(), C4 = /* @__PURE__ */ new Set();
	function w4(e) {
		return typeof e.getRootNode == "function" ? e.getRootNode() : e.nodeType === 9 ? e : e.ownerDocument;
	}
	var T4 = A.d;
	A.d = {
		f: function() {
			var e = T4.f(), t = cv();
			return e || t;
		},
		r: function(e) {
			var t = vn(e);
			t !== null && t.tag === 5 && t.type === "form" ? gm(t) : T4.r(e);
		},
		D: function(e) {
			T4.D(e), e3("dns-prefetch", e, null);
		},
		C: function(e, t) {
			T4.C(e, t), e3("preconnect", e, t);
		},
		L: function(e, t, n) {
			T4.L(e, t, n);
			var r = E4;
			if (r && e && t) {
				var i = "link[rel=\"preload\"][as=\"" + ur(t) + "\"]";
				t === "image" && n && n.imageSrcSet ? (i += "[imagesrcset=\"" + ur(n.imageSrcSet) + "\"]", typeof n.imageSizes == "string" && (i += "[imagesizes=\"" + ur(n.imageSizes) + "\"]")) : i += "[href=\"" + ur(e) + "\"]";
				var a = i;
				switch (t) {
					case "style":
						a = n3(e);
						break;
					case "script": a = o3(e);
				}
				S4.has(a) || (e = f({
					rel: "preload",
					href: t === "image" && n && n.imageSrcSet ? void 0 : e,
					as: t
				}, n), S4.set(a, e), r.querySelector(i) !== null || t === "style" && r.querySelector(r3(a)) || t === "script" && r.querySelector(s3(a)) || (t = r.createElement("link"), v2(t, "link", e), xn(t), r.head.appendChild(t)));
			}
		},
		m: function(e, t) {
			T4.m(e, t);
			var n = E4;
			if (n && e) {
				var r = t && typeof t.as == "string" ? t.as : "script", i = "link[rel=\"modulepreload\"][as=\"" + ur(r) + "\"][href=\"" + ur(e) + "\"]", a = i;
				switch (r) {
					case "audioworklet":
					case "paintworklet":
					case "serviceworker":
					case "sharedworker":
					case "worker":
					case "script": a = o3(e);
				}
				if (!S4.has(a) && (e = f({
					rel: "modulepreload",
					href: e
				}, t), S4.set(a, e), n.querySelector(i) === null)) {
					switch (r) {
						case "audioworklet":
						case "paintworklet":
						case "serviceworker":
						case "sharedworker":
						case "worker":
						case "script": if (n.querySelector(s3(a))) return;
					}
					r = n.createElement("link"), v2(r, "link", e), xn(r), n.head.appendChild(r);
				}
			}
		},
		X: function(e, t) {
			T4.X(e, t);
			var n = E4;
			if (n && e) {
				var r = bn(n).hoistableScripts, i = o3(e), a = r.get(i);
				a || ((a = n.querySelector(s3(i))) || (e = f({
					src: e,
					async: !0
				}, t), (t = S4.get(i)) && d3(e, t), a = n.createElement("script"), xn(a), v2(a, "link", e), n.head.appendChild(a)), a = {
					type: "script",
					instance: a,
					count: 1,
					state: null
				}, r.set(i, a));
			}
		},
		S: function(e, t, n) {
			T4.S(e, t, n);
			var r = E4;
			if (r && e) {
				var i = bn(r).hoistableStyles, a = n3(e);
				t ||= "default";
				var o = i.get(a);
				if (!o) {
					var s = {
						loading: 0,
						preload: null
					};
					if (o = r.querySelector(r3(a))) s.loading = 5;
					else {
						e = f({
							rel: "stylesheet",
							href: e,
							"data-precedence": t
						}, n), (n = S4.get(a)) && u3(e, n);
						var c = o = r.createElement("link");
						xn(c), v2(c, "link", e), c._p = new Promise(function(e, t) {
							c.onload = e, c.onerror = t;
						}), c.addEventListener("load", function() {
							s.loading |= 1;
						}), c.addEventListener("error", function() {
							s.loading |= 2;
						}), s.loading |= 4, l3(o, t, r);
					}
					o = {
						type: "stylesheet",
						instance: o,
						count: 1,
						state: s
					}, i.set(a, o);
				}
			}
		},
		M: function(e, t) {
			T4.M(e, t);
			var n = E4;
			if (n && e) {
				var r = bn(n).hoistableScripts, i = o3(e), a = r.get(i);
				a || ((a = n.querySelector(s3(i))) || (e = f({
					src: e,
					async: !0,
					type: "module"
				}, t), (t = S4.get(i)) && d3(e, t), a = n.createElement("script"), xn(a), v2(a, "link", e), n.head.appendChild(a)), a = {
					type: "script",
					instance: a,
					count: 1,
					state: null
				}, r.set(i, a));
			}
		}
	};
	var E4 = typeof document > "u" ? null : document;
	function e3(e, t, n) {
		var r = E4;
		if (r && typeof t == "string" && t) {
			var i = ur(t);
			i = "link[rel=\"" + e + "\"][href=\"" + i + "\"]", typeof n == "string" && (i += "[crossorigin=\"" + n + "\"]"), C4.has(i) || (C4.add(i), e = {
				rel: e,
				crossOrigin: n,
				href: t
			}, r.querySelector(i) === null && (t = r.createElement("link"), v2(t, "link", e), xn(t), r.head.appendChild(t)));
		}
	}
	function t3(e, t, n, r) {
		var a = (a = de.current) ? w4(a) : null;
		if (!a) throw Error(i(446));
		switch (e) {
			case "meta":
			case "title": return null;
			case "style": return typeof n.precedence == "string" && typeof n.href == "string" ? (t = n3(n.href), n = bn(a).hoistableStyles, (r = n.get(t)) || (r = {
				type: "style",
				instance: null,
				count: 0,
				state: null
			}, n.set(t, r)), r) : {
				type: "void",
				instance: null,
				count: 0,
				state: null
			};
			case "link":
				if (n.rel === "stylesheet" && typeof n.href == "string" && typeof n.precedence == "string") {
					e = n3(n.href);
					var o = bn(a).hoistableStyles, s = o.get(e);
					if (s || (a = a.ownerDocument || a, s = {
						type: "stylesheet",
						instance: null,
						count: 0,
						state: {
							loading: 0,
							preload: null
						}
					}, o.set(e, s), (o = a.querySelector(r3(e))) && !o._p && (s.instance = o, s.state.loading = 5), S4.has(e) || (n = {
						rel: "preload",
						as: "style",
						href: n.href,
						crossOrigin: n.crossOrigin,
						integrity: n.integrity,
						media: n.media,
						hrefLang: n.hrefLang,
						referrerPolicy: n.referrerPolicy
					}, S4.set(e, n), o || a3(a, e, n, s.state))), t && r === null) throw Error(i(528, ""));
					return s;
				}
				if (t && r !== null) throw Error(i(529, ""));
				return null;
			case "script": return t = n.async, typeof (n = n.src) == "string" && t && typeof t != "function" && typeof t != "symbol" ? (t = o3(n), n = bn(a).hoistableScripts, (r = n.get(t)) || (r = {
				type: "script",
				instance: null,
				count: 0,
				state: null
			}, n.set(t, r)), r) : {
				type: "void",
				instance: null,
				count: 0,
				state: null
			};
			default: throw Error(i(444, e));
		}
	}
	function n3(e) {
		return "href=\"" + ur(e) + "\"";
	}
	function r3(e) {
		return "link[rel=\"stylesheet\"][" + e + "]";
	}
	function i3(e) {
		return f({}, e, {
			"data-precedence": e.precedence,
			precedence: null
		});
	}
	function a3(e, t, n, r) {
		e.querySelector("link[rel=\"preload\"][as=\"style\"][" + t + "]") ? r.loading = 1 : (t = e.createElement("link"), r.preload = t, t.addEventListener("load", function() {
			return r.loading |= 1;
		}), t.addEventListener("error", function() {
			return r.loading |= 2;
		}), v2(t, "link", n), xn(t), e.head.appendChild(t));
	}
	function o3(e) {
		return "[src=\"" + ur(e) + "\"]";
	}
	function s3(e) {
		return "script[async]" + e;
	}
	function c3(e, t, n) {
		if (t.count++, t.instance === null) switch (t.type) {
			case "style":
				var r = e.querySelector("style[data-href~=\"" + ur(n.href) + "\"]");
				if (r) return t.instance = r, xn(r), r;
				var a = f({}, n, {
					"data-href": n.href,
					"data-precedence": n.precedence,
					href: null,
					precedence: null
				});
				return r = (e.ownerDocument || e).createElement("style"), xn(r), v2(r, "style", a), l3(r, n.precedence, e), t.instance = r;
			case "stylesheet":
				a = n3(n.href);
				var o = e.querySelector(r3(a));
				if (o) return t.state.loading |= 4, t.instance = o, xn(o), o;
				r = i3(n), (a = S4.get(a)) && u3(r, a), o = (e.ownerDocument || e).createElement("link"), xn(o);
				var s = o;
				return s._p = new Promise(function(e, t) {
					s.onload = e, s.onerror = t;
				}), v2(o, "link", r), t.state.loading |= 4, l3(o, n.precedence, e), t.instance = o;
			case "script": return o = o3(n.src), (a = e.querySelector(s3(o))) ? (t.instance = a, xn(a), a) : (r = n, (a = S4.get(o)) && (r = f({}, n), d3(r, a)), e = e.ownerDocument || e, a = e.createElement("script"), xn(a), v2(a, "link", r), e.head.appendChild(a), t.instance = a);
			case "void": return null;
			default: throw Error(i(443, t.type));
		}
		else t.type === "stylesheet" && !(t.state.loading & 4) && (r = t.instance, t.state.loading |= 4, l3(r, n.precedence, e));
		return t.instance;
	}
	function l3(e, t, n) {
		for (var r = n.querySelectorAll("link[rel=\"stylesheet\"][data-precedence],style[data-precedence]"), i = r.length ? r[r.length - 1] : null, a = i, o = 0; o < r.length; o++) {
			var s = r[o];
			if (s.dataset.precedence === t) a = s;
			else if (a !== i) break;
		}
		a ? a.parentNode.insertBefore(e, a.nextSibling) : (t = n.nodeType === 9 ? n.head : n).insertBefore(e, t.firstChild);
	}
	function u3(e, t) {
		e.crossOrigin ??= t.crossOrigin, e.referrerPolicy ??= t.referrerPolicy, e.title ??= t.title;
	}
	function d3(e, t) {
		e.crossOrigin ??= t.crossOrigin, e.referrerPolicy ??= t.referrerPolicy, e.integrity ??= t.integrity;
	}
	var f3 = null;
	function p3(e, t, n) {
		if (f3 === null) {
			var r = /* @__PURE__ */ new Map(), i = f3 = /* @__PURE__ */ new Map();
			i.set(n, r);
		} else i = f3, (r = i.get(n)) || (r = /* @__PURE__ */ new Map(), i.set(n, r));
		if (r.has(e)) return r;
		for (r.set(e, null), n = n.getElementsByTagName(e), i = 0; i < n.length; i++) {
			var a = n[i];
			if (!(a[hn] || a[N] || e === "link" && a.getAttribute("rel") === "stylesheet") && a.namespaceURI !== "http://www.w3.org/2000/svg") {
				var o = a.getAttribute(t) || "";
				o = e + o;
				var s = r.get(o);
				s ? s.push(a) : r.set(o, [a]);
			}
		}
		return r;
	}
	function m3(e, t, n) {
		(e = e.ownerDocument || e).head.insertBefore(n, t === "title" ? e.querySelector("head > title") : null);
	}
	function h3(e) {
		return !(e.type === "stylesheet" && !(e.state.loading & 3));
	}
	function g3(e, t, n, r) {
		if (n.type === "stylesheet" && (typeof r.media != "string" || !1 !== matchMedia(r.media).matches) && !(n.state.loading & 4)) {
			if (n.instance === null) {
				var i = n3(r.href), a = t.querySelector(r3(i));
				if (a) {
					typeof (t = a._p) == "object" && t && typeof t.then == "function" && (e.count++, e = v3.bind(e), t.then(e, e)), n.state.loading |= 4, n.instance = a, xn(a);
					return;
				}
				a = t.ownerDocument || t, r = i3(r), (i = S4.get(i)) && u3(r, i), a = a.createElement("link"), xn(a);
				var o = a;
				o._p = new Promise(function(e, t) {
					o.onload = e, o.onerror = t;
				}), v2(a, "link", r), n.instance = a;
			}
			e.stylesheets === null && (e.stylesheets = /* @__PURE__ */ new Map()), e.stylesheets.set(n, t), (t = n.state.preload) && !(n.state.loading & 3) && (e.count++, n = v3.bind(e), t.addEventListener("load", n), t.addEventListener("error", n));
		}
	}
	var _3 = 0;
	function v3() {
		if (this.count--, this.count === 0 && (this.imgCount === 0 || !this.waitingForImages)) {
			if (this.stylesheets) b3(this, this.stylesheets);
			else if (this.unsuspend) {
				var e = this.unsuspend;
				this.unsuspend = null, e();
			}
		}
	}
	var y3 = null;
	function b3(e, t) {
		e.stylesheets = null, e.unsuspend !== null && (e.count++, y3 = /* @__PURE__ */ new Map(), t.forEach(x3, e), y3 = null, v3.call(e));
	}
	function x3(e, t) {
		if (!(t.state.loading & 4)) {
			var n = y3.get(e);
			if (n) var r = n.get(null);
			else {
				n = /* @__PURE__ */ new Map(), y3.set(e, n);
				for (var i = e.querySelectorAll("link[data-precedence],style[data-precedence]"), a = 0; a < i.length; a++) {
					var o = i[a];
					(o.nodeName === "LINK" || o.getAttribute("media") !== "not all") && (n.set(o.dataset.precedence, o), r = o);
				}
				r && n.set(null, r);
			}
			i = t.instance, o = i.getAttribute("data-precedence"), (a = n.get(o) || r) === r && n.set(null, i), n.set(o, i), this.count++, r = v3.bind(this), i.addEventListener("load", r), i.addEventListener("error", r), a ? a.parentNode.insertBefore(i, a.nextSibling) : (e = e.nodeType === 9 ? e.head : e).insertBefore(i, e.firstChild), t.state.loading |= 4;
		}
	}
	var S3 = {
		$$typeof: x,
		Provider: null,
		Consumer: null,
		_currentValue: ae,
		_currentValue2: ae,
		_threadCount: 0
	};
	function C3(e, t, n, r, i, a, o, s, c) {
		this.tag = 1, this.containerInfo = e, this.pingCache = this.current = this.pendingChildren = null, this.timeoutHandle = -1, this.callbackNode = this.next = this.pendingContext = this.context = this.cancelPendingCommit = null, this.callbackPriority = 0, this.expirationTimes = Tt(-1), this.entangledLanes = this.shellSuspendCounter = this.errorRecoveryDisabledLanes = this.expiredLanes = this.warmLanes = this.pingedLanes = this.suspendedLanes = this.pendingLanes = 0, this.entanglements = Tt(0), this.hiddenUpdates = Tt(null), this.identifierPrefix = r, this.onUncaughtError = i, this.onCaughtError = a, this.onRecoverableError = o, this.pooledCache = null, this.pooledCacheLanes = 0, this.formState = c, this.incompleteTransitions = /* @__PURE__ */ new Map();
	}
	function w3(e, t, n, r, i, a) {
		i = function(e) {
			return e ? e = Es : Es;
		}(i), r.context === null ? r.context = i : r.pendingContext = i, r = sd(t), r.payload = { element: n }, (a = a === void 0 ? null : a) !== null && (r.callback = a), (n = cd(e, r, t)) !== null && (rv(n, e, t), ld(n, e, t));
	}
	function T3(e, t) {
		if ((e = e.memoizedState) !== null && e.dehydrated !== null) {
			var n = e.retryLane;
			e.retryLane = n !== 0 && n < t ? n : t;
		}
	}
	function E3(e, t) {
		T3(e, t), (e = e.alternate) && T3(e, t);
	}
	function e6(e) {
		if (e.tag === 13 || e.tag === 31) {
			var t = Cs(e, 67108864);
			t !== null && rv(t, e, 67108864), E3(e, 67108864);
		}
	}
	function t6(e) {
		if (e.tag === 13 || e.tag === 31) {
			var t = tv();
			t = rn(t);
			var n = Cs(e, t);
			n !== null && rv(n, e, t), E3(e, t);
		}
	}
	var n6 = !0;
	function r6(e, t, n, r) {
		var i = k.T;
		k.T = null;
		var a = A.p;
		try {
			A.p = 2, a6(e, t, n, r);
		} finally {
			A.p = a, k.T = i;
		}
	}
	function i6(e, t, n, r) {
		var i = k.T;
		k.T = null;
		var a = A.p;
		try {
			A.p = 8, a6(e, t, n, r);
		} finally {
			A.p = a, k.T = i;
		}
	}
	function a6(e, t, n, r) {
		if (n6) {
			var i = o6(r);
			if (i === null) c2(e, t, r, s6, n), v6(e, r);
			else if (function(e, t, n, r, i) {
				switch (t) {
					case "focusin": return d6 = y6(d6, e, t, n, r, i), !0;
					case "dragenter": return f6 = y6(f6, e, t, n, r, i), !0;
					case "mouseover": return p6 = y6(p6, e, t, n, r, i), !0;
					case "pointerover":
						var a = i.pointerId;
						return m6.set(a, y6(m6.get(a) || null, e, t, n, r, i)), !0;
					case "gotpointercapture": return a = i.pointerId, h6.set(a, y6(h6.get(a) || null, e, t, n, r, i)), !0;
				}
				return !1;
			}(i, e, t, n, r)) r.stopPropagation();
			else if (v6(e, r), t & 4 && -1 < _6.indexOf(e)) {
				for (; i !== null;) {
					var a = vn(i);
					if (a !== null) switch (a.tag) {
						case 3:
							if ((a = a.stateNode).current.memoizedState.isDehydrated) {
								var o = bt(a.pendingLanes);
								if (o !== 0) {
									var s = a;
									for (s.pendingLanes |= 2, s.entangledLanes |= 2; o;) {
										var c = 1 << 31 - mt(o);
										s.entanglements[1] |= c, o &= ~c;
									}
									gy(a), !(K & 6) && (g0 = nt() + 500, _y(0, !1));
								}
							}
							break;
						case 31:
						case 13: (s = Cs(a, 2)) !== null && rv(s, a, 2), cv(), E3(a, 2);
					}
					if ((a = o6(r)) === null && c2(e, t, r, s6, n), a === i) break;
					i = a;
				}
				i !== null && r.stopPropagation();
			} else c2(e, t, r, null, n);
		}
	}
	function o6(e) {
		return e = Tr(e), c6(e);
	}
	var s6 = null;
	function c6(e) {
		if (s6 = null, (e = _n(e)) !== null) {
			var t = a(e);
			if (t === null) e = null;
			else {
				var n = t.tag;
				if (n === 13) {
					if ((e = o(t)) !== null) return e;
					e = null;
				} else if (n === 31) {
					if ((e = s(t)) !== null) return e;
					e = null;
				} else if (n === 3) {
					if (t.stateNode.current.memoizedState.isDehydrated) return t.tag === 3 ? t.stateNode.containerInfo : null;
					e = null;
				} else t !== e && (e = null);
			}
		}
		return s6 = e, null;
	}
	function l6(e) {
		switch (e) {
			case "beforetoggle":
			case "cancel":
			case "click":
			case "close":
			case "contextmenu":
			case "copy":
			case "cut":
			case "auxclick":
			case "dblclick":
			case "dragend":
			case "dragstart":
			case "drop":
			case "focusin":
			case "focusout":
			case "input":
			case "invalid":
			case "keydown":
			case "keypress":
			case "keyup":
			case "mousedown":
			case "mouseup":
			case "paste":
			case "pause":
			case "play":
			case "pointercancel":
			case "pointerdown":
			case "pointerup":
			case "ratechange":
			case "reset":
			case "resize":
			case "seeked":
			case "submit":
			case "toggle":
			case "touchcancel":
			case "touchend":
			case "touchstart":
			case "volumechange":
			case "change":
			case "selectionchange":
			case "textInput":
			case "compositionstart":
			case "compositionend":
			case "compositionupdate":
			case "beforeblur":
			case "afterblur":
			case "beforeinput":
			case "blur":
			case "fullscreenchange":
			case "focus":
			case "hashchange":
			case "popstate":
			case "select":
			case "selectstart": return 2;
			case "drag":
			case "dragenter":
			case "dragexit":
			case "dragleave":
			case "dragover":
			case "mousemove":
			case "mouseout":
			case "mouseover":
			case "pointermove":
			case "pointerout":
			case "pointerover":
			case "scroll":
			case "touchmove":
			case "wheel":
			case "mouseenter":
			case "mouseleave":
			case "pointerenter":
			case "pointerleave": return 8;
			case "message": switch (rt()) {
				case it: return 2;
				case at: return 8;
				case ot:
				case st: return 32;
				case ct: return 268435456;
				default: return 32;
			}
			default: return 32;
		}
	}
	var u6 = !1, d6 = null, f6 = null, p6 = null, m6 = /* @__PURE__ */ new Map(), h6 = /* @__PURE__ */ new Map(), g6 = [], _6 = "mousedown mouseup touchcancel touchend touchstart auxclick dblclick pointercancel pointerdown pointerup dragend dragstart drop compositionend compositionstart keydown keypress keyup input textInput copy cut paste click change contextmenu reset".split(" ");
	function v6(e, t) {
		switch (e) {
			case "focusin":
			case "focusout":
				d6 = null;
				break;
			case "dragenter":
			case "dragleave":
				f6 = null;
				break;
			case "mouseover":
			case "mouseout":
				p6 = null;
				break;
			case "pointerover":
			case "pointerout":
				m6.delete(t.pointerId);
				break;
			case "gotpointercapture":
			case "lostpointercapture": h6.delete(t.pointerId);
		}
	}
	function y6(e, t, n, r, i, a) {
		return e === null || e.nativeEvent !== a ? (e = {
			blockedOn: t,
			domEventName: n,
			eventSystemFlags: r,
			nativeEvent: a,
			targetContainers: [i]
		}, t !== null && (t = vn(t)) !== null && e6(t)) : (e.eventSystemFlags |= r, t = e.targetContainers, i !== null && t.indexOf(i) === -1 && t.push(i)), e;
	}
	function b6(e) {
		var t = _n(e.target);
		if (t !== null) {
			var n = a(t);
			if (n !== null) {
				if ((t = n.tag) === 13) {
					if ((t = o(n)) !== null) {
						e.blockedOn = t, sn(e.priority, function() {
							t6(n);
						});
						return;
					}
				} else if (t === 31) {
					if ((t = s(n)) !== null) {
						e.blockedOn = t, sn(e.priority, function() {
							t6(n);
						});
						return;
					}
				} else if (t === 3 && n.stateNode.current.memoizedState.isDehydrated) {
					e.blockedOn = n.tag === 3 ? n.stateNode.containerInfo : null;
					return;
				}
			}
		}
		e.blockedOn = null;
	}
	function x6(e) {
		if (e.blockedOn !== null) return !1;
		for (var t = e.targetContainers; 0 < t.length;) {
			var n = o6(e.nativeEvent);
			if (n === null) {
				n = e.nativeEvent;
				var r = new n.constructor(n.type, n);
				wr = r, n.target.dispatchEvent(r), wr = null;
			} else return (t = vn(n)) !== null && e6(t), e.blockedOn = n, !1;
			t.shift();
		}
		return !0;
	}
	function S6(e, t, n) {
		x6(e) && n.delete(t);
	}
	function C6() {
		u6 = !1, d6 !== null && x6(d6) && (d6 = null), f6 !== null && x6(f6) && (f6 = null), p6 !== null && x6(p6) && (p6 = null), m6.forEach(S6), h6.forEach(S6);
	}
	function w6(e, n) {
		e.blockedOn === n && (e.blockedOn = null, u6 || (u6 = !0, t.unstable_scheduleCallback(t.unstable_NormalPriority, C6)));
	}
	var T6 = null;
	function E6(e) {
		T6 !== e && (T6 = e, t.unstable_scheduleCallback(t.unstable_NormalPriority, function() {
			T6 === e && (T6 = null);
			for (var t = 0; t < e.length; t += 3) {
				var n = e[t], r = e[t + 1], i = e[t + 2];
				if (typeof r != "function") {
					if (c6(r || n) === null) continue;
					break;
				}
				var a = vn(n);
				a !== null && (e.splice(t, 3), t -= 3, mm(a, {
					pending: !0,
					data: i,
					method: n.method,
					action: r
				}, r, i));
			}
		}));
	}
	function eb(e) {
		function t(t) {
			return w6(t, e);
		}
		d6 !== null && w6(d6, e), f6 !== null && w6(f6, e), p6 !== null && w6(p6, e), m6.forEach(t), h6.forEach(t);
		for (var n = 0; n < g6.length; n++) {
			var r = g6[n];
			r.blockedOn === e && (r.blockedOn = null);
		}
		for (; 0 < g6.length && (n = g6[0]).blockedOn === null;) b6(n), n.blockedOn === null && g6.shift();
		if ((n = (e.ownerDocument || e).$$reactFormReplay) != null) for (r = 0; r < n.length; r += 3) {
			var i = n[r], a = n[r + 1], o = i[ln] || null;
			if (typeof a == "function") o || E6(n);
			else if (o) {
				var s = null;
				if (a && a.hasAttribute("formAction")) {
					if (i = a, o = a[ln] || null) s = o.formAction;
					else if (c6(i) !== null) continue;
				} else s = o.action;
				typeof s == "function" ? n[r + 1] = s : (n.splice(r, 3), r -= 3), E6(n);
			}
		}
	}
	function tb() {
		function e(e) {
			e.canIntercept && e.info === "react-transition" && e.intercept({
				handler: function() {
					return new Promise(function(e) {
						return i = e;
					});
				},
				focusReset: "manual",
				scroll: "manual"
			});
		}
		function t() {
			i !== null && (i(), i = null), r || setTimeout(n, 20);
		}
		function n() {
			if (!r && !navigation.transition) {
				var e = navigation.currentEntry;
				e && e.url != null && navigation.navigate(e.url, {
					state: e.getState(),
					info: "react-transition",
					history: "replace"
				});
			}
		}
		if (typeof navigation == "object") {
			var r = !1, i = null;
			return navigation.addEventListener("navigate", e), navigation.addEventListener("navigatesuccess", t), navigation.addEventListener("navigateerror", t), setTimeout(n, 100), function() {
				r = !0, navigation.removeEventListener("navigate", e), navigation.removeEventListener("navigatesuccess", t), navigation.removeEventListener("navigateerror", t), i !== null && (i(), i = null);
			};
		}
	}
	function nb(e) {
		this._internalRoot = e;
	}
	function rb(e) {
		this._internalRoot = e;
	}
	rb.prototype.render = nb.prototype.render = function(e) {
		var t = this._internalRoot;
		if (t === null) throw Error(i(409));
		w3(t.current, tv(), e, t, null, null);
	}, rb.prototype.unmount = nb.prototype.unmount = function() {
		var e = this._internalRoot;
		if (e !== null) {
			this._internalRoot = null;
			var t = e.containerInfo;
			w3(e.current, 2, null, e, null, null), cv(), t[un] = null;
		}
	}, rb.prototype.unstable_scheduleHydration = function(e) {
		if (e) {
			var t = on();
			e = {
				blockedOn: null,
				target: e,
				priority: t
			};
			for (var n = 0; n < g6.length && t !== 0 && t < g6[n].priority; n++);
			g6.splice(n, 0, e), n === 0 && b6(e);
		}
	};
	var ib = n.version;
	if (ib !== "19.2.7") throw Error(i(527, ib, "19.2.7"));
	A.findDOMNode = function(e) {
		var t = e._reactInternals;
		if (t === void 0) throw typeof e.render == "function" ? Error(i(188)) : (e = Object.keys(e).join(","), Error(i(268, e)));
		return e = function(e) {
			var t = e.alternate;
			if (!t) {
				if ((t = a(e)) === null) throw Error(i(188));
				return t === e ? e : null;
			}
			for (var n = e, r = t;;) {
				var o = n.return;
				if (o === null) break;
				var s = o.alternate;
				if (s === null) {
					if ((r = o.return) !== null) {
						n = r;
						continue;
					}
					break;
				}
				if (o.child === s.child) {
					for (s = o.child; s;) {
						if (s === n) return c(o), e;
						if (s === r) return c(o), t;
						s = s.sibling;
					}
					throw Error(i(188));
				}
				if (n.return !== r.return) n = o, r = s;
				else {
					for (var l = !1, u = o.child; u;) {
						if (u === n) {
							l = !0, n = o, r = s;
							break;
						}
						if (u === r) {
							l = !0, r = o, n = s;
							break;
						}
						u = u.sibling;
					}
					if (!l) {
						for (u = s.child; u;) {
							if (u === n) {
								l = !0, n = s, r = o;
								break;
							}
							if (u === r) {
								l = !0, r = s, n = o;
								break;
							}
							u = u.sibling;
						}
						if (!l) throw Error(i(189));
					}
				}
				if (n.alternate !== r) throw Error(i(190));
			}
			if (n.tag !== 3) throw Error(i(188));
			return n.stateNode.current === n ? e : t;
		}(t), e = e === null ? null : u(e), e = e === null ? null : e.stateNode;
	};
	var ab = {
		bundleType: 0,
		version: "19.2.7",
		rendererPackageName: "react-dom",
		currentDispatcherRef: k,
		reconcilerVersion: "19.2.7"
	};
	if (typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ < "u") {
		var ob = __REACT_DEVTOOLS_GLOBAL_HOOK__;
		if (!ob.isDisabled && ob.supportsFiber) try {
			dt = ob.inject(ab), ft = ob;
		} catch {}
	}
	e.createRoot = function(e, t) {
		if (!e || e.nodeType !== 1 && e.nodeType !== 9 && e.nodeType !== 11) throw Error(i(299));
		var n = !1, r = "", a = uh, o = dh, s = fh;
		return t != null && (!0 === t.unstable_strictMode && (n = !0), t.identifierPrefix !== void 0 && (r = t.identifierPrefix), t.onUncaughtError !== void 0 && (a = t.onUncaughtError), t.onCaughtError !== void 0 && (o = t.onCaughtError), t.onRecoverableError !== void 0 && (s = t.onRecoverableError)), t = function(e, t, n, r, i, a, o, s, c, l, u, d) {
			return e = new C3(e, t, n, o, c, l, u, d, s), t = 1, !0 === a && (t |= 24), a = tc(3, null, null, t), e.current = a, a.stateNode = e, t = tu(), t.refCount++, e.pooledCache = t, t.refCount++, a.memoizedState = {
				element: r,
				isDehydrated: n,
				cache: t
			}, ad(a), e;
		}(e, 1, !1, null, null, n, r, null, a, o, s, tb), e[un] = t.current, o2(e), new nb(t);
	};
})), 
// node_modules/react-dom/client.js
t = /* @__PURE__ */ e(((e, t) => {
	function n() {
		if (typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ < "u" && typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE == "function") try {
			__REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(n);
		} catch (e) {
			console.error(e);
		}
	}
	n(), t.exports = m();
})), 
// node_modules/@tanstack/react-query/build/modern/IsRestoringProvider.js
g = /* @__PURE__ */ ((e, t, n) => (n = e == null ? {} : o(i(e)), s(h(n, "default", {
	value: e,
	enumerable: !0
}), e)))(d(), 1), _ = g.createContext(!1), v = () => g.useContext(_);
_.Provider;
// node_modules/react/cjs/react-jsx-runtime.production.js
var y = /* @__PURE__ */ e(((e) => {
	var t = Symbol.for("react.transitional.element");
	function n(e, n, r) {
		var i = null;
		if (r !== void 0 && (i = "" + r), n.key !== void 0 && (i = "" + n.key), "key" in n) for (var a in r = {}, n) a !== "key" && (r[a] = n[a]);
		else r = n;
		return n = r.ref, {
			$$typeof: t,
			type: e,
			key: i,
			ref: n === void 0 ? null : n,
			props: r
		};
	}
	e.jsx = n, e.jsxs = n;
})), 
// node_modules/@tanstack/react-query/build/modern/QueryClientProvider.js
b = (/* @__PURE__ */ e(((e, t) => {
	t.exports = y();
})))(), x = g.createContext(void 0), S = (e) => {
	let t = g.useContext(x);
	if (e) return e;
	if (!t) throw Error("No QueryClient set, use QueryClientProvider to set one");
	return t;
}, C = ({ client: e, children: t }) => (g.useEffect(() => (e.mount(), () => {
	e.unmount();
}), [e]), /* @__PURE__ */ b.jsx(x.Provider, {
	value: e,
	children: t
})), ee = g.createContext((
// node_modules/@tanstack/react-query/build/modern/QueryErrorResetBoundary.js
function() {
	let e = !1;
	return {
		clearReset: () => {
			e = !1;
		},
		reset: () => {
			e = !0;
		},
		isReset: () => e
	};
})()), te = () => g.useContext(ee), 
// node_modules/@tanstack/query-core/build/modern/subscribable.js
w = class {
	constructor() {
		this.listeners = /* @__PURE__ */ new Set(), this.subscribe = this.subscribe.bind(this);
	}
	subscribe(e) {
		return this.listeners.add(e), this.onSubscribe(), () => {
			this.listeners.delete(e), this.onUnsubscribe();
		};
	}
	hasListeners() {
		return this.listeners.size > 0;
	}
	onSubscribe() {}
	onUnsubscribe() {}
}, T = new class extends w {
	#e;
	#t;
	#n;
	constructor() {
		super(), this.#n = (e) => {
			if (typeof window < "u" && window.addEventListener) {
				let t = () => e();
				return window.addEventListener("visibilitychange", t, !1), () => {
					window.removeEventListener("visibilitychange", t);
				};
			}
		};
	}
	onSubscribe() {
		this.#t || this.setEventListener(this.#n);
	}
	onUnsubscribe() {
		this.hasListeners() || (this.#t?.(), this.#t = void 0);
	}
	setEventListener(e) {
		this.#n = e, this.#t?.(), this.#t = e((e) => {
			typeof e == "boolean" ? this.setFocused(e) : this.onFocus();
		});
	}
	setFocused(e) {
		this.#e !== e && (this.#e = e, this.onFocus());
	}
	onFocus() {
		let e = this.isFocused();
		this.listeners.forEach((t) => {
			t(e);
		});
	}
	isFocused() {
		return typeof this.#e == "boolean" ? this.#e : globalThis.document?.visibilityState !== "hidden";
	}
}(), 
// node_modules/@tanstack/query-core/build/modern/timeoutManager.js
E = {
	setTimeout: (e, t) => setTimeout(e, t),
	clearTimeout: (e) => clearTimeout(e),
	setInterval: (e, t) => setInterval(e, t),
	clearInterval: (e) => clearInterval(e)
}, D = new class {
	#e = E;
	setTimeoutProvider(e) {
		this.#e = e;
	}
	setTimeout(e, t) {
		return this.#e.setTimeout(e, t);
	}
	clearTimeout(e) {
		this.#e.clearTimeout(e);
	}
	setInterval(e, t) {
		return this.#e.setInterval(e, t);
	}
	clearInterval(e) {
		this.#e.clearInterval(e);
	}
}(), 
// node_modules/@tanstack/query-core/build/modern/utils.js
ne = typeof window > "u" || "Deno" in globalThis;
function re() {}
function O(e) {
	return typeof e == "number" && e >= 0 && e !== 1e400;
}
function ie(e, t) {
	return Math.max(e + (t || 0) - Date.now(), 0);
}
function k(e, t) {
	return typeof e == "function" ? e(t) : e;
}
function A(e, t) {
	let { type: n = "all", exact: r, fetchStatus: i, predicate: a, queryKey: o, stale: s } = e;
	if (o) {
		if (r) {
			if (t.queryHash !== oe(o, t.options)) return !1;
		} else if (!ce(t.queryKey, o)) return !1;
	}
	if (n !== "all") {
		let e = t.isActive();
		if (n === "active" && !e || n === "inactive" && e) return !1;
	}
	return !(typeof s == "boolean" && t.isStale() !== s || i && i !== t.state.fetchStatus || a && !a(t));
}
function ae(e, t) {
	let { exact: n, status: r, predicate: i, mutationKey: a } = e;
	if (a) {
		if (!t.options.mutationKey) return !1;
		if (n) {
			if (se(t.options.mutationKey) !== se(a)) return !1;
		} else if (!ce(t.options.mutationKey, a)) return !1;
	}
	return !(r && t.state.status !== r || i && !i(t));
}
function oe(e, t) {
	return (t?.queryKeyHashFn || se)(e);
}
function se(e) {
	return JSON.stringify(e, (e, t) => de(t) ? Object.keys(t).sort().reduce((e, n) => (e[n] = t[n], e), {}) : t);
}
function ce(e, t) {
	if (e === t) return !0;
	if (typeof e != typeof t) return !1;
	if (e && t && typeof e == "object" && typeof t == "object") {
		if (Array.isArray(e) !== Array.isArray(t)) return !1;
		if (Array.isArray(e) && Array.isArray(t)) {
			if (t.length > e.length) return !1;
			for (let n = 0; n < t.length; n++) if (!ce(e[n], t[n])) return !1;
			return !0;
		}
		let n = Object.keys(t);
		for (let r of n) if (!ce(e[r], t[r])) return !1;
		return !0;
	}
	return !1;
}
var j = Object.prototype.hasOwnProperty;
function M(e, t, n = 0) {
	if (e === t) return e;
	if (n > 500) return t;
	let r = ue(e) && ue(t);
	if (!r && !(de(e) && de(t))) return t;
	let i = (r ? e : Object.keys(e)).length, a = r ? t : Object.keys(t), o = a.length, s = r ? Array(o) : {}, c = 0;
	for (let l = 0; l < o; l++) {
		let o = r ? l : a[l], u = e[o], d = t[o];
		if (u === d) {
			s[o] = u, (r ? l < i : j.call(e, o)) && c++;
			continue;
		}
		if (u === null || d === null || typeof u != "object" || typeof d != "object") {
			s[o] = d;
			continue;
		}
		let f = M(u, d, n + 1);
		s[o] = f, f === u && c++;
	}
	return i === o && c === i ? e : s;
}
function le(e, t) {
	if (!t || Object.keys(e).length !== Object.keys(t).length) return !1;
	for (let n of Object.keys(e)) if (!j.call(t, n) || e[n] !== t[n]) return !1;
	return !0;
}
function ue(e) {
	return Array.isArray(e) && e.length === Object.keys(e).length;
}
function de(e) {
	if (!fe(e)) return !1;
	let t = Object.getPrototypeOf(e), n = t?.constructor;
	if (n === void 0) return !0;
	if (typeof n != "function") return !1;
	let r = n.prototype;
	return !(!fe(r) || !r.hasOwnProperty("isPrototypeOf") || t !== Object.prototype);
}
function fe(e) {
	return Object.prototype.toString.call(e) === "[object Object]";
}
function pe(e, t, n) {
	return typeof n.structuralSharing == "function" ? n.structuralSharing(e, t) : n.structuralSharing === !1 ? t : M(e, t);
}
function me(e, t, n, r) {
	let i = r ? [t, ...e] : [...e, t];
	return n && i.length > n ? r ? i.slice(0, n) : i.slice(-n) : i;
}
var he = Symbol();
function ge(e, t) {
	return !e.queryFn && t?.initialPromise ? () => t.initialPromise : !e.queryFn || e.queryFn === he ? () => Promise.reject(/* @__PURE__ */ Error(`Missing queryFn: '${e.queryHash}'`)) : e.queryFn;
}
function _e(e, t) {
	return typeof e == "function" ? e(...t) : !!e;
}
var ve = Symbol(), ye = () => ne;
function be(e, { pages: t, pageParams: n }) {
	let r = t.length - 1;
	return t.length > 0 ? e.getNextPageParam(t[r], t, n[r], n) : void 0;
}
function xe(e, { pages: t, pageParams: n }) {
	return t.length > 0 ? e.getPreviousPageParam?.(t[0], t, n[0], n) : void 0;
}
// node_modules/@tanstack/query-core/build/modern/notifyManager.js
var Se = function(e) {
	setTimeout(e, 0);
}, Ce = function() {
	let e = [], t = 0, n = (e) => {
		e();
	}, r = (e) => {
		e();
	}, i = Se, a = (r) => {
		t ? e.push(r) : i(() => {
			n(r);
		});
	}, o = () => {
		let t = e;
		e = [], t.length && i(() => {
			r(() => {
				t.forEach((e) => {
					n(e);
				});
			});
		});
	};
	return {
		batch: (e) => {
			let n;
			t++;
			try {
				n = e();
			} finally {
				--t || o();
			}
			return n;
		},
		batchCalls: (e) => (...t) => {
			a(() => {
				e(...t);
			});
		},
		schedule: a,
		setNotifyFunction: (e) => {
			n = e;
		},
		setBatchNotifyFunction: (e) => {
			r = e;
		},
		setScheduler: (e) => {
			i = e;
		}
	};
}(), 
// node_modules/@tanstack/query-core/build/modern/removable.js
we = class {
	#e;
	destroy() {
		this.clearGcTimeout();
	}
	scheduleGc() {
		this.clearGcTimeout(), O(this.gcTime) && (this.#e = D.setTimeout(() => {
			this.optionalRemove();
		}, this.gcTime));
	}
	updateGcTime(e) {
		this.gcTime = Math.max(this.gcTime || 0, e ?? (ye() ? 1e400 : 3e5));
	}
	clearGcTimeout() {
		this.#e !== void 0 && (D.clearTimeout(this.#e), this.#e = void 0);
	}
}, Te = new class extends w {
	#e = !0;
	#t;
	#n;
	constructor() {
		super(), this.#n = (e) => {
			if (typeof window < "u" && window.addEventListener) {
				let t = () => e(!0), n = () => e(!1);
				return window.addEventListener("online", t, !1), window.addEventListener("offline", n, !1), () => {
					window.removeEventListener("online", t), window.removeEventListener("offline", n);
				};
			}
		};
	}
	onSubscribe() {
		this.#t || this.setEventListener(this.#n);
	}
	onUnsubscribe() {
		this.hasListeners() || (this.#t?.(), this.#t = void 0);
	}
	setEventListener(e) {
		this.#n = e, this.#t?.(), this.#t = e(this.setOnline.bind(this));
	}
	setOnline(e) {
		this.#e !== e && (this.#e = e, this.listeners.forEach((t) => {
			t(e);
		}));
	}
	isOnline() {
		return this.#e;
	}
}();
// node_modules/@tanstack/query-core/build/modern/retryer.js
function Ee(e) {
	return Math.min(1e3 * 2 ** e, 3e4);
}
function et(e) {
	return (e ?? "online") !== "online" || Te.isOnline();
}
var tt = class extends Error {
	constructor(e) {
		super("CancelledError"), this.revert = e?.revert, this.silent = e?.silent;
	}
};
function nt(e) {
	let t = !1, n = 0, r, i = "pending", a, o, s = new Promise((e, t) => {
		a = e, o = t;
	});
	s.catch(re);
	let c = () => i !== "pending", l = (t) => {
		if (!c()) {
			let n = new tt(t);
			h(n), e.onCancel?.(n);
		}
	}, u = () => {
		t = !0;
	}, d = () => {
		t = !1;
	}, f = () => T.isFocused() && (e.networkMode === "always" || Te.isOnline()) && e.canRun(), p = () => et(e.networkMode) && e.canRun(), m = (e) => {
		c() || (r?.(), i = "resolved", a(e));
	}, h = (e) => {
		c() || (r?.(), i = "rejected", o(e));
	}, g = (t) => new Promise((n) => {
		r = (e) => {
			(c() || t()) && n(e);
		}, e.onPause?.();
	}).then(() => {
		r = void 0, c() || e.onContinue?.();
	}), _ = () => {
		if (c()) return;
		let r, i = n === 0 ? e.initialPromise : void 0;
		try {
			r = i ?? e.fn();
		} catch (e) {
			r = Promise.reject(e);
		}
		Promise.resolve(r).then(m).catch((r) => {
			if (c()) return;
			let i = e.retry ?? (ye() ? 0 : 3), a = e.retryDelay ?? Ee, o = typeof a == "function" ? a(n, r) : a, s = i === !0 || typeof i == "number" && n < i || typeof i == "function" && i(n, r);
			t || !s ? h(r) : (n++, e.onFail?.(n, r), function(e) {
				return new Promise((t) => {
					D.setTimeout(t, e);
				});
			}(o).then(() => c() || f() ? void 0 : g(f)).then(() => {
				t ? h(r) : _();
			}));
		});
	};
	return {
		promise: s,
		status: () => i,
		cancel: l,
		continue: () => (r?.(), s),
		cancelRetry: u,
		continueRetry: d,
		canStart: p,
		start: () => (p() ? _() : g(p).then(_), s)
	};
}
// node_modules/@tanstack/query-core/build/modern/query.js
var rt = class extends we {
	#e;
	#t;
	#n;
	#r;
	#i;
	#a;
	#o;
	#s;
	#c;
	constructor(e) {
		super(), this.#c = !1, this.#s = e.defaultOptions, this.setOptions(e.options), this.observers = [], this.#i = e.client, this.#r = this.#i.getQueryCache(), this.queryKey = e.queryKey, this.queryHash = e.queryHash, this.#t = ot(this.options), this.state = e.state ?? this.#t, this.scheduleGc();
	}
	get meta() {
		return this.options.meta;
	}
	get queryType() {
		return this.#e;
	}
	get promise() {
		return this.#a?.promise;
	}
	setOptions(e) {
		if (this.options = {
			...this.#s,
			...e
		}, e?._type && (this.#e = e._type), this.updateGcTime(this.options.gcTime), this.state && this.state.data === void 0) {
			let e = ot(this.options);
			e.data !== void 0 && (this.setState(at(e.data, e.dataUpdatedAt)), this.#t = e);
		}
	}
	optionalRemove() {
		!this.observers.length && this.state.fetchStatus === "idle" && this.#r.remove(this);
	}
	setData(e, t) {
		let n = pe(this.state.data, e, this.options);
		return this.#u({
			data: n,
			type: "success",
			dataUpdatedAt: t?.updatedAt,
			manual: t?.manual
		}), n;
	}
	setState(e) {
		this.#u({
			type: "setState",
			state: e
		});
	}
	cancel(e) {
		let t = this.#a?.promise;
		return this.#a?.cancel(e), t ? t.then(re).catch(re) : Promise.resolve();
	}
	destroy() {
		this.cancel({ silent: !0 }), super.destroy();
	}
	get resetState() {
		return this.#t;
	}
	reset() {
		this.cancel({ silent: !0 }), this.setState(this.resetState);
	}
	isActive() {
		return this.observers.some((e) => k(e.options.enabled, this) !== !1);
	}
	isDisabled() {
		return this.getObserversCount() > 0 ? !this.isActive() : this.options.queryFn === he || !this.isFetched();
	}
	isFetched() {
		return this.state.dataUpdateCount + this.state.errorUpdateCount > 0;
	}
	isStatic() {
		return this.state.data !== void 0 && this.getObserversCount() > 0 && this.observers.some((e) => k(e.options.staleTime, this) === "static");
	}
	isStale() {
		return this.getObserversCount() > 0 ? this.observers.some((e) => e.getCurrentResult().isStale) : this.state.data === void 0 || this.state.isInvalidated;
	}
	isStaleByTime(e = 0) {
		return this.state.data === void 0 ? !0 : e === "static" ? !1 : this.state.isInvalidated ? !0 : !ie(this.state.dataUpdatedAt, e);
	}
	onFocus() {
		this.observers.find((e) => e.shouldFetchOnWindowFocus())?.refetch({ cancelRefetch: !1 }), this.#a?.continue();
	}
	onOnline() {
		this.observers.find((e) => e.shouldFetchOnReconnect())?.refetch({ cancelRefetch: !1 }), this.#a?.continue();
	}
	addObserver(e) {
		this.observers.includes(e) || (this.observers.push(e), this.clearGcTimeout(), this.#r.notify({
			type: "observerAdded",
			query: this,
			observer: e
		}));
	}
	removeObserver(e) {
		let t = this.observers.indexOf(e);
		t !== -1 && (this.observers.splice(t, 1), this.observers.length || (this.#a && (this.#c || this.state.fetchStatus === "paused" && this.state.status === "pending" ? this.#a.cancel({ revert: !0 }) : this.#a.cancelRetry()), this.#l()), this.#r.notify({
			type: "observerRemoved",
			query: this,
			observer: e
		}));
	}
	getObserversCount() {
		return this.observers.length;
	}
	invalidate() {
		this.state.isInvalidated || this.#u({ type: "invalidate" });
	}
	async fetch(e, t) {
		if (this.state.fetchStatus !== "idle" && this.#a?.status() !== "rejected") {
			if (this.state.data !== void 0 && t?.cancelRefetch) this.cancel({ silent: !0 });
			else if (this.#a && this.#o) return this.#a.continueRetry(), this.#o;
		}
		if (e && this.setOptions(e), !this.options.queryFn) {
			let e = this.observers.find((e) => e.options.queryFn);
			e && this.setOptions(e.options);
		}
		let n = new AbortController(), r = (e) => {
			Object.defineProperties(e, {
				[ve]: {
					value: n.signal,
					enumerable: !0
				},
				signal: {
					enumerable: !0,
					get: () => (this.#c = !0, n.signal)
				}
			});
		}, i = () => {
			let e = ge(this.options, t), n = (() => {
				let e = {
					client: this.#i,
					queryKey: this.queryKey,
					meta: this.meta
				};
				return r(e), e;
			})();
			return this.#c = !1, this.options.persister ? this.options.persister(e, n, this) : e(n);
		}, a = (() => {
			let e = {
				fetchOptions: t,
				options: this.options,
				queryKey: this.queryKey,
				client: this.#i,
				state: this.state,
				fetchFn: i
			};
			return r(e), e;
		})();
		(this.#e === "infinite" ? (
		// node_modules/@tanstack/query-core/build/modern/infiniteQueryBehavior.js
		function(e) {
			return { onFetch: (t, n) => {
				let r = t.options, i = t.fetchOptions?.meta?.fetchMore?.direction, a = t.state.data?.pages || [], o = t.state.data?.pageParams || [], s = {
					pages: [],
					pageParams: []
				}, c = 0, l = async () => {
					let n = !1, l = t, u = (e) => {
						(function(e, t, n, r) {
							let i = !1, a;
							return Object.defineProperties(e, {
								[ve]: { value: r },
								signal: {
									enumerable: !0,
									get: () => (a ??= t(), i || (i = !0, a.aborted ? n() : a.addEventListener("abort", n, { once: !0 })), a)
								}
							}), e;
						})(e, () => t.signal, () => n = !0, l[ve]);
					}, d = ge(t.options, t.fetchOptions), f = async (e, r, i) => {
						if (n) return Promise.reject(t.signal.reason);
						if (r == null && e.pages.length) return Promise.resolve(e);
						let a = (() => {
							let e = {
								client: t.client,
								queryKey: t.queryKey,
								pageParam: r,
								direction: i ? "backward" : "forward",
								meta: t.options.meta
							};
							return u(e), e;
						})(), o = await d(a), { maxPages: s } = t.options;
						return {
							pages: me(e.pages, o, s, i),
							pageParams: me(e.pageParams, r, s, i)
						};
					};
					if (i && a.length) {
						let e = i === "backward", t = e ? xe : be, n = {
							pages: a,
							pageParams: o
						};
						s = await f(n, t(r, n), e);
					} else {
						let t = e ?? a.length;
						do {
							let e = c === 0 ? o[0] === void 0 ? r.initialPageParam : o[0] : be(r, s);
							if (c > 0 && e == null) break;
							s = await f(s, e), c++;
						} while (c < t);
					}
					return s;
				};
				t.fetchFn = t.options.persister ? () => t.options.persister?.(l, {
					client: t.client,
					queryKey: t.queryKey,
					meta: t.options.meta,
					signal: t.signal
				}, n) : l;
			} };
		})(this.options.pages) : this.options.behavior)?.onFetch(a, this), this.#n = this.state, (this.state.fetchStatus === "idle" || this.state.fetchMeta !== a.fetchOptions?.meta) && this.#u({
			type: "fetch",
			meta: a.fetchOptions?.meta
		}), this.fetchSnapshot = {};
		let o = this.#a = nt({
			initialPromise: t?.initialPromise,
			fn: a.fetchFn,
			onCancel: (e) => {
				e instanceof tt && e.revert && this.setState({
					...this.#n,
					fetchStatus: "idle"
				}), n.abort();
			},
			onFail: (e, t) => {
				this.#u({
					type: "failed",
					failureCount: e,
					error: t
				});
			},
			onPause: () => {
				this.#u({ type: "pause" });
			},
			onContinue: () => {
				this.#u({ type: "continue" });
			},
			retry: a.options.retry,
			retryDelay: a.options.retryDelay,
			networkMode: a.options.networkMode,
			canRun: () => !0
		}), s = (async () => {
			try {
				let e = await o.promise;
				if (e === void 0) throw Error(`${this.queryHash} data is undefined`);
				return this.setData(e), this.#r.config.onSuccess?.(e, this), this.#r.config.onSettled?.(e, this.state.error, this), e;
			} catch (e) {
				if (e instanceof tt) {
					if (e.silent) {
						if (this.#a !== o && this.#o) return this.#o;
						throw e;
					}
					if (e.revert) {
						if (this.state.data === void 0) throw e;
						return this.state.data;
					}
				}
				throw this.#u({
					type: "error",
					error: e
				}), this.#r.config.onError?.(e, this), this.#r.config.onSettled?.(this.state.data, e, this), e;
			} finally {
				this.#a === o && (this.#a = void 0, this.#o = void 0, this.fetchSnapshot = void 0), this.#l();
			}
		})();
		return this.#o = s, o.start(), s;
	}
	#l() {
		this.#r.get(this.queryHash) === this && this.scheduleGc();
	}
	#u(e) {
		let t = (t) => {
			switch (e.type) {
				case "failed": return {
					...t,
					fetchFailureCount: e.failureCount,
					fetchFailureReason: e.error
				};
				case "pause": return {
					...t,
					fetchStatus: "paused"
				};
				case "continue": return {
					...t,
					fetchStatus: "fetching"
				};
				case "fetch": return {
					...t,
					...it(t.data, this.options),
					fetchMeta: e.meta ?? null
				};
				case "success": {
					let n = {
						...t,
						...at(e.data, e.dataUpdatedAt),
						dataUpdateCount: t.dataUpdateCount + 1,
						...!e.manual && {
							fetchStatus: "idle",
							fetchFailureCount: 0,
							fetchFailureReason: null
						}
					};
					return this.#n = e.manual ? n : void 0, !e.manual && this.fetchSnapshot && (this.fetchSnapshot.state = n), n;
				}
				case "error": {
					let n = e.error;
					return {
						...t,
						error: n,
						errorUpdateCount: t.errorUpdateCount + 1,
						errorUpdatedAt: Date.now(),
						fetchFailureCount: t.fetchFailureCount + 1,
						fetchFailureReason: n,
						fetchStatus: "idle",
						status: "error",
						isInvalidated: !0
					};
				}
				case "invalidate": return {
					...t,
					isInvalidated: !0
				};
				case "setState": return {
					...t,
					...e.state
				};
			}
		};
		this.state = t(this.state), Ce.batch(() => {
			this.observers.slice().forEach((e) => {
				e.onQueryUpdate();
			}), this.#r.notify({
				query: this,
				type: "updated",
				action: e
			});
		});
	}
};
function it(e, t) {
	return {
		fetchFailureCount: 0,
		fetchFailureReason: null,
		fetchStatus: et(t.networkMode) ? "fetching" : "paused",
		...e === void 0 && {
			error: null,
			status: "pending"
		}
	};
}
function at(e, t) {
	return {
		data: e,
		dataUpdatedAt: t ?? Date.now(),
		error: null,
		isInvalidated: !1,
		status: "success"
	};
}
function ot(e) {
	let t = typeof e.initialData == "function" ? e.initialData() : e.initialData, n = t !== void 0, r = n ? typeof e.initialDataUpdatedAt == "function" ? e.initialDataUpdatedAt() : e.initialDataUpdatedAt : 0;
	return {
		data: t,
		dataUpdateCount: 0,
		dataUpdatedAt: n ? r ?? Date.now() : 0,
		error: null,
		errorUpdateCount: 0,
		errorUpdatedAt: 0,
		fetchFailureCount: 0,
		fetchFailureReason: null,
		fetchMeta: null,
		isInvalidated: !1,
		status: n ? "success" : "pending",
		fetchStatus: "idle"
	};
}
// node_modules/@tanstack/query-core/build/modern/queryObserver.js
var st = class extends w {
	#e;
	#t = void 0;
	#n = void 0;
	#r = void 0;
	#i;
	#a;
	#o;
	#s;
	#c;
	#l;
	#u;
	#d;
	#f;
	#p = /* @__PURE__ */ new Set();
	constructor(e, t) {
		super(), this.options = t, this.#e = e, this.#a = null, this.bindMethods(), this.setOptions(t);
	}
	bindMethods() {
		this.refetch = this.refetch.bind(this);
	}
	onSubscribe() {
		this.listeners.size === 1 && (this.#t.addObserver(this), ct(this.#t, this.options) ? this.#m() : this.updateResult(), this.#y());
	}
	onUnsubscribe() {
		this.hasListeners() || this.destroy();
	}
	shouldFetchOnReconnect() {
		return lt(this.#t, this.options, this.options.refetchOnReconnect);
	}
	shouldFetchOnWindowFocus() {
		return lt(this.#t, this.options, this.options.refetchOnWindowFocus);
	}
	destroy() {
		this.listeners = /* @__PURE__ */ new Set(), this.#b(), this.#x(), this.#t.removeObserver(this);
	}
	setOptions(e) {
		let t = this.options, n = this.#t;
		if (this.options = this.#e.defaultQueryOptions(e), this.options.enabled !== void 0 && typeof this.options.enabled != "boolean" && typeof this.options.enabled != "function" && typeof k(this.options.enabled, this.#t) != "boolean") throw Error("Expected enabled to be a boolean or a callback that returns a boolean");
		this.#S(), this.#t.setOptions(this.options), t._defaulted && !le(this.options, t) && this.#e.getQueryCache().notify({
			type: "observerOptionsUpdated",
			query: this.#t,
			observer: this
		});
		let r = this.hasListeners();
		r && ut(this.#t, n, this.options, t) && this.#m(), this.updateResult(), r && (this.#t !== n || k(this.options.enabled, this.#t) !== k(t.enabled, this.#t) || k(this.options.staleTime, this.#t) !== k(t.staleTime, this.#t)) && this.#g();
		let i = this.#_();
		r && (this.#t !== n || k(this.options.enabled, this.#t) !== k(t.enabled, this.#t) || i !== this.#f) && this.#v(i);
	}
	getOptimisticResult(e) {
		let t = this.#e.getQueryCache().build(this.#e, e), n = this.createResult(t, e);
		return le(this.getCurrentResult(), n) || (this.#r = n, this.#i = e), n;
	}
	getCurrentResult() {
		return this.#r;
	}
	trackResult(e, t) {
		return new Proxy(e, { get: (e, n) => (this.trackProp(n), t?.(n), Reflect.get(e, n)) });
	}
	trackProp(e) {
		this.#p.add(e);
	}
	getCurrentQuery() {
		return this.#t;
	}
	refetch({ ...e } = {}) {
		return this.fetch({ ...e });
	}
	fetchOptimistic(e) {
		let t = this.#e.defaultQueryOptions(e), n = this.#e.getQueryCache().build(this.#e, t), r = () => {}, i, a = new Promise((e) => {
			i = e, r = this.#e.getQueryCache().subscribe((i) => {
				i.type === "updated" && i.query.queryHash === n.queryHash && n.state.data !== void 0 && (r(), e(this.createResult(n, t)));
			});
		});
		return Promise.race([n.fetch(t).then(() => {
			let e = this.createResult(n, t);
			return i?.(e), e;
		}).finally(() => {
			r();
		}), a]);
	}
	fetch(e) {
		return this.#m({
			...e,
			cancelRefetch: e.cancelRefetch ?? !0
		}).then(() => (this.updateResult(), this.#r));
	}
	#m(e) {
		this.#S();
		let t = this.#t.fetch(this.options, e);
		return e?.throwOnError || (t = t.catch(re)), t;
	}
	#h(e) {
		return !ye() && k(this.options.enabled, this.#t) !== !1 && O(e);
	}
	#g() {
		this.#b();
		let e = k(this.options.staleTime, this.#t);
		if (this.#r.isStale || !this.#h(e)) return;
		let t = ie(this.#r.dataUpdatedAt, e) + 1;
		this.#u = D.setTimeout(() => {
			this.#r.isStale || this.updateResult();
		}, t);
	}
	#_() {
		return k(this.options.refetchInterval, this.#t) ?? !1;
	}
	#v(e) {
		this.#x(), this.#f = e, this.#f !== 0 && this.#h(this.#f) && (this.#d = D.setInterval(() => {
			(this.options.refetchIntervalInBackground || T.isFocused()) && this.#m();
		}, this.#f));
	}
	#y() {
		this.#g(), this.#v(this.#_());
	}
	#b() {
		this.#u !== void 0 && (D.clearTimeout(this.#u), this.#u = void 0);
	}
	#x() {
		this.#d !== void 0 && (D.clearInterval(this.#d), this.#d = void 0);
	}
	createResult(e, t) {
		let n = this.#t, r = this.options, i = this.#r, a = this.#i, o = e === n ? this.#n : e.state, { state: s } = e, c = { ...s }, l = !1, u;
		if (t._optimisticResults) {
			let i = this.hasListeners(), a = !i && ct(e, t), o = i && ut(e, n, t, r);
			(a || o) && (c = {
				...c,
				...it(s.data, e.options)
			}), t._optimisticResults === "isRestoring" && (c.fetchStatus = "idle");
		}
		let { error: d, errorUpdatedAt: f, status: p } = c;
		u = c.data;
		let m = !1;
		if (t.placeholderData !== void 0 && u === void 0 && p === "pending") {
			let e, n = i?.isPlaceholderData && t.placeholderData === a?.placeholderData;
			n ? (e = i.data, m = !0) : e = typeof t.placeholderData == "function" ? t.placeholderData(this.#l?.state.data, this.#l) : t.placeholderData, (n || e !== void 0) && (p = "success", u = pe(t.select && !m ? this.#s : i?.data, e, t), l = !0);
		}
		if (t.select && u !== void 0 && !m) {
			if (u === this.#s && t.select === this.#o) u = this.#c;
			else try {
				this.#o = t.select, this.#s = u, u = t.select(u), u = pe(i?.data, u, t), this.#c = u, this.#a = null;
			} catch (e) {
				this.#a = e;
			}
		} else t.select && u !== void 0 || (this.#s = void 0, this.#a = null);
		this.#a && (d = this.#a, u = this.#c, f = i?.error === d ? i.errorUpdatedAt : Date.now(), p = "error", l = !1);
		let h = c.fetchStatus === "fetching", g = p === "pending", _ = p === "error", v = g && h, y = u !== void 0;
		return {
			status: p,
			fetchStatus: c.fetchStatus,
			isPending: g,
			isSuccess: p === "success",
			isError: _,
			isInitialLoading: v,
			isLoading: v,
			data: u,
			dataUpdatedAt: c.dataUpdatedAt,
			error: d,
			errorUpdatedAt: f,
			failureCount: c.fetchFailureCount,
			failureReason: c.fetchFailureReason,
			errorUpdateCount: c.errorUpdateCount,
			isFetched: e.isFetched(),
			isFetchedAfterMount: c.dataUpdateCount > o.dataUpdateCount || c.errorUpdateCount > o.errorUpdateCount,
			isFetching: h,
			isRefetching: h && !g,
			isLoadingError: _ && !y,
			isPaused: c.fetchStatus === "paused",
			isPlaceholderData: l,
			isRefetchError: _ && y,
			isStale: dt(e, t),
			refetch: this.refetch,
			isEnabled: k(t.enabled, e) !== !1
		};
	}
	updateResult() {
		let e = this.#r, t = this.createResult(this.#t, this.options);
		if (this.#i = this.options, this.#t.state.data !== void 0 && (this.#l = this.#t), le(t, e)) return;
		this.#r = t;
		let n = (() => {
			if (!e) return !0;
			let { notifyOnChangeProps: t } = this.options, n = typeof t == "function" ? t() : t;
			if (n === "all" || !n && !this.#p.size || this.options.throwOnError && this.#r.error !== e.error) return !0;
			for (let t of n ?? this.#p) if (this.#r[t] !== e[t]) return !0;
			return !1;
		})();
		Ce.batch(() => {
			n && this.listeners.forEach((e) => {
				e(this.#r);
			}), this.#e.getQueryCache().notify({
				query: this.#t,
				type: "observerResultsUpdated"
			});
		});
	}
	#S() {
		let e = this.#e.getQueryCache().build(this.#e, this.options);
		if (e === this.#t) return;
		let t = this.#t;
		this.#t = e, this.#n = e.state, this.hasListeners() && (t?.removeObserver(this), e.addObserver(this));
	}
	onQueryUpdate() {
		this.updateResult(), this.hasListeners() && this.#y();
	}
};
function ct(e, t) {
	return k(t.enabled, e) !== !1 && e.state.data === void 0 && (e.state.status !== "error" || k(t.retryOnMount, e) !== !1) || e.state.data !== void 0 && lt(e, t, t.refetchOnMount);
}
function lt(e, t, n) {
	if (k(t.enabled, e) !== !1 && k(t.staleTime, e) !== "static") {
		let r = k(n, e);
		return r === "always" || r !== !1 && dt(e, t);
	}
	return !1;
}
function ut(e, t, n, r) {
	return (e !== t || k(r.enabled, e) === !1) && (!n.suspense || e.state.status !== "error") && dt(e, n);
}
function dt(e, t) {
	return k(t.enabled, e) !== !1 && e.isStaleByTime(k(t.staleTime, e));
}
// node_modules/@tanstack/query-core/build/modern/mutation.js
var ft = class extends we {
	#e;
	#t;
	#n;
	#r;
	constructor(e) {
		super(), this.#e = e.client, this.mutationId = e.mutationId, this.#n = e.mutationCache, this.#t = [], this.state = e.state || pt(), this.setOptions(e.options), this.scheduleGc();
	}
	setOptions(e) {
		this.options = e, this.updateGcTime(this.options.gcTime);
	}
	get meta() {
		return this.options.meta;
	}
	addObserver(e) {
		this.#t.includes(e) || (this.#t.push(e), this.clearGcTimeout(), this.#n.notify({
			type: "observerAdded",
			mutation: this,
			observer: e
		}));
	}
	removeObserver(e) {
		this.#t = this.#t.filter((t) => t !== e), this.#n.has(this) && this.scheduleGc(), this.#n.notify({
			type: "observerRemoved",
			mutation: this,
			observer: e
		});
	}
	optionalRemove() {
		this.#t.length || (this.state.status === "pending" ? this.scheduleGc() : this.#n.remove(this));
	}
	continue() {
		return this.#r?.continue() ?? (this.state.status === "pending" ? this.execute(this.state.variables) : Promise.resolve());
	}
	async execute(e) {
		let t = () => {
			this.#i({ type: "continue" });
		}, n = {
			client: this.#e,
			meta: this.options.meta,
			mutationKey: this.options.mutationKey
		}, r = this.#r = nt({
			fn: () => this.options.mutationFn ? this.options.mutationFn(e, n) : Promise.reject(/* @__PURE__ */ Error("No mutationFn found")),
			onFail: (e, t) => {
				this.#i({
					type: "failed",
					failureCount: e,
					error: t
				});
			},
			onPause: () => {
				this.#i({ type: "pause" });
			},
			onContinue: t,
			retry: this.options.retry ?? 0,
			retryDelay: this.options.retryDelay,
			networkMode: this.options.networkMode,
			canRun: () => this.#n.canRun(this)
		}), i = this.state.status === "pending", a = !r.canStart();
		try {
			if (i) t();
			else {
				this.#i({
					type: "pending",
					variables: e,
					isPaused: a
				}), this.#n.config.onMutate && await this.#n.config.onMutate(e, this, n);
				let t = await this.options.onMutate?.(e, n);
				t !== this.state.context && this.#i({
					type: "pending",
					context: t,
					variables: e,
					isPaused: a
				});
			}
			this.state.isPaused && r.canStart() && t();
			let o = await r.start();
			return await this.#n.config.onSuccess?.(o, e, this.state.context, this, n), await this.options.onSuccess?.(o, e, this.state.context, n), await this.#n.config.onSettled?.(o, null, this.state.variables, this.state.context, this, n), await this.options.onSettled?.(o, null, e, this.state.context, n), this.#i({
				type: "success",
				data: o
			}), o;
		} catch (t) {
			try {
				await this.#n.config.onError?.(t, e, this.state.context, this, n);
			} catch (e) {
				Promise.reject(e);
			}
			try {
				await this.options.onError?.(t, e, this.state.context, n);
			} catch (e) {
				Promise.reject(e);
			}
			try {
				await this.#n.config.onSettled?.(void 0, t, this.state.variables, this.state.context, this, n);
			} catch (e) {
				Promise.reject(e);
			}
			try {
				await this.options.onSettled?.(void 0, t, e, this.state.context, n);
			} catch (e) {
				Promise.reject(e);
			}
			throw this.#i({
				type: "error",
				error: t
			}), t;
		} finally {
			this.#r === r && (this.#r = void 0), this.#n.runNext(this);
		}
	}
	#i(e) {
		let t = (t) => {
			switch (e.type) {
				case "failed": return {
					...t,
					failureCount: e.failureCount,
					failureReason: e.error
				};
				case "pause": return {
					...t,
					isPaused: !0
				};
				case "continue": return {
					...t,
					isPaused: !1
				};
				case "pending": return {
					...t,
					context: e.context,
					data: void 0,
					failureCount: 0,
					failureReason: null,
					error: null,
					isPaused: e.isPaused,
					status: "pending",
					variables: e.variables,
					submittedAt: Date.now()
				};
				case "success": return {
					...t,
					data: e.data,
					failureCount: 0,
					failureReason: null,
					error: null,
					status: "success",
					isPaused: !1
				};
				case "error": return {
					...t,
					data: void 0,
					error: e.error,
					failureCount: t.failureCount + 1,
					failureReason: e.error,
					isPaused: !1,
					status: "error"
				};
			}
		};
		this.state = t(this.state), Ce.batch(() => {
			this.#t.forEach((t) => {
				t.onMutationUpdate(e);
			}), this.#n.notify({
				mutation: this,
				type: "updated",
				action: e
			});
		});
	}
};
function pt() {
	return {
		context: void 0,
		data: void 0,
		error: null,
		failureCount: 0,
		failureReason: null,
		isPaused: !1,
		status: "idle",
		variables: void 0,
		submittedAt: 0
	};
}
// node_modules/@tanstack/query-core/build/modern/mutationCache.js
var mt = class extends w {
	#e;
	#t;
	#n;
	constructor(e = {}) {
		super(), this.config = e, this.#e = /* @__PURE__ */ new Set(), this.#t = /* @__PURE__ */ new Map(), this.#n = 0;
	}
	build(e, t, n) {
		let r = new ft({
			client: e,
			mutationCache: this,
			mutationId: ++this.#n,
			options: e.defaultMutationOptions(t),
			state: n
		});
		return this.add(r), r;
	}
	add(e) {
		this.#e.add(e);
		let t = ht(e);
		if (typeof t == "string") {
			let n = this.#t.get(t);
			n ? n.push(e) : this.#t.set(t, [e]);
		}
		this.notify({
			type: "added",
			mutation: e
		});
	}
	remove(e) {
		if (this.#e.delete(e)) {
			e.destroy();
			let t = ht(e);
			if (typeof t == "string") {
				let n = this.#t.get(t);
				if (n) {
					if (n.length > 1) {
						let t = n.indexOf(e);
						t !== -1 && n.splice(t, 1);
					} else n[0] === e && this.#t.delete(t);
				}
			}
		}
		this.notify({
			type: "removed",
			mutation: e
		});
	}
	has(e) {
		return this.#e.has(e);
	}
	canRun(e) {
		let t = ht(e);
		if (typeof t == "string") {
			let n = this.#t.get(t)?.find((e) => e.state.status === "pending");
			return !n || n === e;
		}
		return !0;
	}
	runNext(e) {
		let t = ht(e);
		return typeof t == "string" ? (this.#t.get(t)?.find((t) => t !== e && t.state.isPaused))?.continue() ?? Promise.resolve() : Promise.resolve();
	}
	clear() {
		Ce.batch(() => {
			let e = this.getAll();
			this.#e.clear(), this.#t.clear(), e.forEach((e) => e.destroy()), e.forEach((e) => {
				this.notify({
					type: "removed",
					mutation: e
				});
			});
		});
	}
	getAll() {
		return Array.from(this.#e);
	}
	find(e) {
		let t = {
			exact: !0,
			...e
		};
		return this.getAll().find((e) => ae(t, e));
	}
	findAll(e = {}) {
		return this.getAll().filter((t) => ae(e, t));
	}
	notify(e) {
		Ce.batch(() => {
			this.listeners.forEach((t) => {
				t(e);
			});
		});
	}
	resumePausedMutations() {
		let e = this.getAll().filter((e) => e.state.isPaused);
		return Ce.batch(() => Promise.all(e.map((e) => e.continue().catch(re))));
	}
};
function ht(e) {
	return e.options.scope?.id;
}
// node_modules/@tanstack/query-core/build/modern/mutationObserver.js
var gt = class extends w {
	#e;
	#t = void 0;
	#n;
	#r;
	constructor(e, t) {
		super(), this.#e = e, this.setOptions(t), this.bindMethods(), this.#i();
	}
	bindMethods() {
		this.mutate = this.mutate.bind(this), this.reset = this.reset.bind(this);
	}
	setOptions(e) {
		let t = this.options;
		this.options = this.#e.defaultMutationOptions(e), t && !le(this.options, t) && this.#e.getMutationCache().notify({
			type: "observerOptionsUpdated",
			mutation: this.#n,
			observer: this
		}), t?.mutationKey && this.options.mutationKey && se(t.mutationKey) !== se(this.options.mutationKey) ? this.reset() : this.#n?.state.status === "pending" && this.#n.setOptions(this.options);
	}
	onSubscribe() {
		this.listeners.size === 1 && this.#n && (this.#n.addObserver(this), this.#i());
	}
	onUnsubscribe() {
		this.hasListeners() || this.#n?.removeObserver(this);
	}
	onMutationUpdate(e) {
		this.#i(), this.#a(e);
	}
	getCurrentResult() {
		return this.#t;
	}
	reset() {
		this.#n?.removeObserver(this), this.#n = void 0, this.#i(), this.#a();
	}
	mutate(e, t) {
		return this.#r = t, this.#n?.removeObserver(this), this.#n = this.#e.getMutationCache().build(this.#e, this.options), this.#n.addObserver(this), this.#n.execute(e);
	}
	#i() {
		let e = this.#n?.state ?? pt();
		this.#t = {
			...e,
			isPending: e.status === "pending",
			isSuccess: e.status === "success",
			isError: e.status === "error",
			isIdle: e.status === "idle",
			mutate: this.mutate,
			reset: this.reset
		};
	}
	#a(e) {
		Ce.batch(() => {
			let t = this.#r;
			if (t && this.hasListeners()) {
				let n = this.#t.variables, r = this.#t.context, i = {
					client: this.#e,
					meta: this.options.meta,
					mutationKey: this.options.mutationKey
				};
				if (e?.type === "success") {
					try {
						t.onSuccess?.(e.data, n, r, i);
					} catch (e) {
						Promise.reject(e);
					}
					try {
						t.onSettled?.(e.data, null, n, r, i);
					} catch (e) {
						Promise.reject(e);
					}
				} else if (e?.type === "error") {
					try {
						t.onError?.(e.error, n, r, i);
					} catch (e) {
						Promise.reject(e);
					}
					try {
						t.onSettled?.(void 0, e.error, n, r, i);
					} catch (e) {
						Promise.reject(e);
					}
				}
			}
			this.listeners.forEach((e) => {
				e(this.#t);
			});
		});
	}
}, 
// node_modules/@tanstack/query-core/build/modern/queryCache.js
_t = class extends w {
	#e;
	constructor(e = {}) {
		super(), this.config = e, this.#e = /* @__PURE__ */ new Map();
	}
	build(e, t, n) {
		let r = t.queryKey, i = t.queryHash ?? oe(r, t), a = this.get(i);
		return a || (a = new rt({
			client: e,
			queryKey: r,
			queryHash: i,
			options: e.defaultQueryOptions(t),
			state: n,
			defaultOptions: e.getQueryDefaults(r)
		}), this.add(a)), a;
	}
	add(e) {
		this.#e.has(e.queryHash) || (this.#e.set(e.queryHash, e), this.notify({
			type: "added",
			query: e
		}));
	}
	remove(e) {
		this.#e.get(e.queryHash) === e && (e.destroy(), this.#e.delete(e.queryHash), this.notify({
			type: "removed",
			query: e
		}));
	}
	clear() {
		Ce.batch(() => {
			this.getAll().forEach((e) => {
				this.remove(e);
			});
		});
	}
	get(e) {
		return this.#e.get(e);
	}
	getAll() {
		return [...this.#e.values()];
	}
	find(e) {
		let t = {
			exact: !0,
			...e
		};
		return this.getAll().find((e) => A(t, e));
	}
	findAll(e = {}) {
		let t = this.getAll();
		return Object.keys(e).length > 0 ? t.filter((t) => A(e, t)) : t;
	}
	notify(e) {
		Ce.batch(() => {
			this.listeners.forEach((t) => {
				t(e);
			});
		});
	}
	onFocus() {
		Ce.batch(() => {
			this.getAll().forEach((e) => {
				e.onFocus();
			});
		});
	}
	onOnline() {
		Ce.batch(() => {
			this.getAll().forEach((e) => {
				e.onOnline();
			});
		});
	}
}, 
// node_modules/@tanstack/query-core/build/modern/queryClient.js
vt = class {
	#e;
	#t;
	#n;
	#r;
	#i;
	#a;
	#o;
	#s;
	constructor(e = {}) {
		this.#e = e.queryCache || new _t(), this.#t = e.mutationCache || new mt(), this.#n = e.defaultOptions || {}, this.#r = /* @__PURE__ */ new Map(), this.#i = /* @__PURE__ */ new Map(), this.#a = 0;
	}
	mount() {
		this.#a++, this.#a === 1 && (this.#o = T.subscribe(async (e) => {
			e && (await this.resumePausedMutations(), this.#e.onFocus());
		}), this.#s = Te.subscribe(async (e) => {
			e && (await this.resumePausedMutations(), this.#e.onOnline());
		}));
	}
	unmount() {
		this.#a--, this.#a === 0 && (this.#o?.(), this.#o = void 0, this.#s?.(), this.#s = void 0);
	}
	isFetching(e) {
		return this.#e.findAll({
			...e,
			fetchStatus: "fetching"
		}).length;
	}
	isMutating(e) {
		return this.#t.findAll({
			...e,
			status: "pending"
		}).length;
	}
	getQueryData(e) {
		let t = this.defaultQueryOptions({ queryKey: e });
		return this.#e.get(t.queryHash)?.state.data;
	}
	ensureQueryData(e) {
		let t = this.defaultQueryOptions(e), n = this.#e.build(this, t), r = n.state.data;
		return r === void 0 ? this.fetchQuery(e) : (e.revalidateIfStale && n.isStaleByTime(k(t.staleTime, n)) && this.prefetchQuery(t), Promise.resolve(r));
	}
	getQueriesData(e) {
		return this.#e.findAll(e).map(({ queryKey: e, state: t }) => [e, t.data]);
	}
	setQueryData(e, t, n) {
		let r = this.defaultQueryOptions({ queryKey: e }), i = function(e, t) {
			return typeof e == "function" ? e(t) : e;
		}(t, this.#e.get(r.queryHash)?.state.data);
		if (i !== void 0) return this.#e.build(this, r).setData(i, {
			...n,
			manual: !0
		});
	}
	setQueriesData(e, t, n) {
		return Ce.batch(() => this.#e.findAll(e).map(({ queryKey: e }) => [e, this.setQueryData(e, t, n)]));
	}
	getQueryState(e) {
		let t = this.defaultQueryOptions({ queryKey: e });
		return this.#e.get(t.queryHash)?.state;
	}
	removeQueries(e) {
		let t = this.#e;
		Ce.batch(() => {
			t.findAll(e).forEach((e) => {
				t.remove(e);
			});
		});
	}
	resetQueries(e, t) {
		let n = this.#e;
		return Ce.batch(() => {
			let r = n.findAll(e), i = new Set(r);
			return r.forEach((e) => {
				e.reset();
			}), this.refetchQueries({
				type: "active",
				predicate: (e) => i.has(e)
			}, t);
		});
	}
	cancelQueries(e, t = {}) {
		let n = {
			revert: !0,
			...t
		}, r = Ce.batch(() => this.#e.findAll(e).map((e) => e.cancel(n)));
		return Promise.all(r).then(re).catch(re);
	}
	invalidateQueries(e, t = {}) {
		return Ce.batch(() => (this.#e.findAll(e).forEach((e) => {
			e.invalidate();
		}), e?.refetchType === "none" ? Promise.resolve() : this.refetchQueries({
			...e,
			type: e?.refetchType ?? e?.type ?? "active"
		}, t)));
	}
	refetchQueries(e, t = {}) {
		let n = {
			...t,
			cancelRefetch: t.cancelRefetch ?? !0
		}, r = Ce.batch(() => this.#e.findAll(e).filter((e) => !e.isDisabled() && !e.isStatic()).map((e) => {
			let t = e.fetch(void 0, n), r = e.state.fetchStatus === "paused";
			return (!n.throwOnError || r) && (t = t.catch(re)), r ? Promise.resolve() : t;
		}));
		return Promise.all(r).then(re);
	}
	async query(e) {
		let t = this.defaultQueryOptions(e);
		t.retry === void 0 && (t.retry = !1);
		let n = this.#e.build(this, t), r = n.isStaleByTime(k(t.staleTime, n)) ? await n.fetch(t) : n.state.data, i = t.select;
		return i ? i(r) : r;
	}
	fetchQuery(e) {
		let t = this.defaultQueryOptions(e);
		t.retry === void 0 && (t.retry = !1);
		let n = this.#e.build(this, t);
		return n.isStaleByTime(k(t.staleTime, n)) ? n.fetch(t) : Promise.resolve(n.state.data);
	}
	prefetchQuery(e) {
		return this.fetchQuery(e).then(re).catch(re);
	}
	infiniteQuery(e) {
		return e._type = "infinite", this.query(e);
	}
	fetchInfiniteQuery(e) {
		return e._type = "infinite", this.fetchQuery(e);
	}
	prefetchInfiniteQuery(e) {
		return this.fetchInfiniteQuery(e).then(re).catch(re);
	}
	ensureInfiniteQueryData(e) {
		return e._type = "infinite", this.ensureQueryData(e);
	}
	resumePausedMutations() {
		return Te.isOnline() ? this.#t.resumePausedMutations() : Promise.resolve();
	}
	getQueryCache() {
		return this.#e;
	}
	getMutationCache() {
		return this.#t;
	}
	getDefaultOptions() {
		return this.#n;
	}
	setDefaultOptions(e) {
		this.#n = e;
	}
	setQueryDefaults(e, t) {
		this.#r.set(se(e), {
			queryKey: e,
			defaultOptions: t
		});
	}
	getQueryDefaults(e) {
		let t = [...this.#r.values()], n = {};
		return t.forEach((t) => {
			ce(e, t.queryKey) && Object.assign(n, t.defaultOptions);
		}), n;
	}
	setMutationDefaults(e, t) {
		this.#i.set(se(e), {
			mutationKey: e,
			defaultOptions: t
		});
	}
	getMutationDefaults(e) {
		let t = [...this.#i.values()], n = {};
		return t.forEach((t) => {
			ce(e, t.mutationKey) && Object.assign(n, t.defaultOptions);
		}), n;
	}
	defaultQueryOptions(e) {
		if (e._defaulted) return e;
		let t = {
			...this.#n.queries,
			...this.getQueryDefaults(e.queryKey),
			...e,
			_defaulted: !0
		};
		return t.queryHash ||= oe(t.queryKey, t), t.refetchOnReconnect === void 0 && (t.refetchOnReconnect = t.networkMode !== "always"), t.throwOnError === void 0 && (t.throwOnError = !!t.suspense), !t.networkMode && t.persister && (t.networkMode = "offlineFirst"), t.queryFn === he && (t.enabled = !1), t;
	}
	defaultMutationOptions(e) {
		return e?._defaulted ? e : {
			...this.#n.mutations,
			...e?.mutationKey && this.getMutationDefaults(e.mutationKey),
			...e,
			_defaulted: !0
		};
	}
	clear() {
		this.#e.clear(), this.#t.clear();
	}
}, 
// node_modules/@tanstack/react-query/build/modern/errorBoundaryUtils.js
yt = (e, t, n) => {
	let r = n?.state.status === "error" && typeof e.throwOnError == "function" ? _e(e.throwOnError, [n.state.error, n]) : e.throwOnError;
	(e.suspense || r) && (t.isReset() || (e.retryOnMount = !1));
}, bt = (e) => {
	g.useEffect(() => {
		e.clearReset();
	}, [e]);
}, xt = ({ result: e, errorResetBoundary: t, throwOnError: n, query: r, suspense: i }) => e.isError && !t.isReset() && !e.isFetching && r && (i && e.data === void 0 || _e(n, [e.error, r])), 
// node_modules/@tanstack/react-query/build/modern/suspense.js
St = (e) => {
	if (e.suspense) {
		let t = (e) => e === "static" ? e : Math.max(e ?? 1e3, 1e3), n = e.staleTime;
		e.staleTime = typeof n == "function" ? (...e) => t(n(...e)) : t(n), typeof e.gcTime == "number" && (e.gcTime = Math.max(e.gcTime, 1e3));
	}
}, Ct = (e, t) => e?.suspense && t.isPending, wt = (e, t, n) => t.fetchOptimistic(e).catch(() => {
	n.clearReset();
});
// node_modules/@tanstack/react-query/build/modern/useQuery.js
function Tt(e, t) {
	return (
	// node_modules/@tanstack/react-query/build/modern/useBaseQuery.js
	function(e, t, n) {
		let r = v(), i = te(), a = S(n), o = a.defaultQueryOptions(e), s = a.getQueryCache().get(o.queryHash), c = e.subscribed !== !1;
		o._optimisticResults = r ? "isRestoring" : c ? "optimistic" : void 0, St(o), yt(o, i, s), bt(i);
		let [l] = g.useState(() => new t(a, o)), u = l.getOptimisticResult(o);
		g.useEffect(() => {
			l.setOptions(o);
		}, [o, l]);
		let d = !r && c;
		if (g.useSyncExternalStore(g.useCallback((e) => {
			let t = d ? l.subscribe(Ce.batchCalls(e)) : re;
			return l.updateResult(), t;
		}, [l, d]), () => l.getCurrentResult(), () => l.getCurrentResult()), Ct(o, u)) throw wt(o, l, i);
		if (xt({
			result: u,
			errorResetBoundary: i,
			throwOnError: o.throwOnError,
			query: s ?? a.getQueryCache().get(o.queryHash),
			suspense: o.suspense
		})) throw u.error;
		return o.notifyOnChangeProps ? u : l.trackResult(u);
	})(e, st, t);
}
// node_modules/@tanstack/react-query/build/modern/useMutation.js
function Et(e, t) {
	let n = S(t), [r] = g.useState(() => new gt(n, e));
	g.useEffect(() => {
		r.setOptions(e);
	}, [r, e]);
	let i = g.useSyncExternalStore(g.useCallback((e) => r.subscribe(Ce.batchCalls(e)), [r]), () => r.getCurrentResult(), () => r.getCurrentResult()), a = g.useCallback((...e) => {
		r.mutate(e[0], e[1]).catch(re);
	}, [r]);
	if (i.error && _e(r.options.throwOnError, [i.error])) throw i.error;
	return {
		...i,
		mutate: a,
		mutateAsync: i.mutate
	};
}
// node_modules/zod/v4/core/util.js
function en(e) {
	let t = Object.values(e).filter((e) => typeof e == "number");
	return Object.entries(e).filter(([e, n]) => t.indexOf(+e) === -1).map(([e, t]) => t);
}
function tn(e, t = "|") {
	return e.map((e) => Sn(e)).join(t);
}
function nn(e, t) {
	return typeof t == "bigint" ? t.toString() : t;
}
var rn = class {
	constructor(e) {
		this._getter = e, this._value = void 0;
	}
	get value() {
		let e = this._getter;
		return e !== void 0 && (this._value = e(), this._getter = void 0), this._value;
	}
};
function an(e) {
	return new rn(e);
}
function on(e) {
	let t = +!!e.startsWith("^"), n = e.endsWith("$") ? e.length - 1 : e.length;
	return e.slice(t, n);
}
function sn(e, t, n) {
	Object.defineProperty(e, t, {
		value: n,
		writable: !0,
		enumerable: !0,
		configurable: !0
	});
}
function cn(e) {
	let t = Object.getOwnPropertyDescriptor(e, "shape");
	return t?.get ? t.get.raw : t?.value;
}
function N(e) {
	return cn(e._zod.def) ?? e._zod.def.shape;
}
function ln(e, t, n) {
	Object.defineProperty(e, t, {
		get() {
			let e = n();
			return sn(this, t, e), e;
		},
		enumerable: !0,
		configurable: !0
	});
}
function un(e, t, n) {
	t in e ? sn(e, t, n) : e[t] = n;
}
function dn(e, t, n, r) {
	let i = N(t);
	for (let a of n) {
		let n = Object.getOwnPropertyDescriptor(i, a);
		n.enumerable && (n.get ? ln(e, a, () => {
			let e = t._zod.def.shape[a];
			return r ? r(e, a) : e;
		}) : un(e, a, r ? r(n.value, a) : n.value));
	}
}
function fn(...e) {
	let t = {};
	for (let n of e) {
		let e = Object.getOwnPropertyDescriptors(n);
		Object.assign(t, e);
	}
	return Object.defineProperties({}, t);
}
function pn(e) {
	return JSON.stringify(e);
}
var mn = "captureStackTrace" in Error ? Error.captureStackTrace : (...e) => {};
function hn(e) {
	return typeof e == "object" && !!e && !Array.isArray(e);
}
var gn = /* @__PURE__*/ an(() => {
	if (Er.jitless || typeof navigator < "u" && navigator?.userAgent?.includes("Cloudflare")) return !1;
	try {
		return Function(""), !0;
	} catch {
		return !1;
	}
});
function _n(e) {
	if (hn(e) === !1) return !1;
	let t = e.constructor;
	if (t === void 0 || typeof t != "function") return !0;
	let n = t.prototype;
	return hn(n) !== !1 && Object.prototype.hasOwnProperty.call(n, "isPrototypeOf") !== !1;
}
function vn(e) {
	return _n(e) ? { ...e } : Array.isArray(e) ? [...e] : e instanceof Map ? new Map(e) : e instanceof Set ? new Set(e) : e;
}
var yn = /* @__PURE__*/ new Set([
	"string",
	"number",
	"symbol"
]);
function bn(e) {
	return e.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function xn(e, t, n) {
	let r = new e._zod.constr(t ?? e._zod.def);
	return (!t || n?.parent) && (r._zod.parent = e), r;
}
function P(e) {
	let t = e;
	if (!t) return {};
	if (typeof t == "string") return { error: () => t };
	if (t?.message !== void 0) {
		if (t?.error !== void 0) throw Error("Cannot specify both `message` and `error` params");
		t.error = t.message;
	}
	return delete t.message, typeof t.error == "string" ? {
		...t,
		error: () => t.error
	} : t;
}
function Sn(e) {
	return typeof e == "bigint" ? e.toString() + "n" : typeof e == "string" ? `"${e}"` : `${e}`;
}
var Cn = {
	safeint: [-(2 ** 53 - 1), 2 ** 53 - 1],
	int32: [-0x80000000, 0x7fffffff],
	uint32: [0, 0xffffffff],
	float32: [-34028234663852886e22, 34028234663852886e22],
	float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
}, n = {
	int64: [/* @__PURE__*/ BigInt("-9223372036854775808"), /* @__PURE__*/ BigInt("9223372036854775807")],
	uint64: [/* @__PURE__*/ BigInt(0), /* @__PURE__*/ BigInt("18446744073709551615")]
};
function Tn(e, t) {
	let n = N(e), r = [];
	for (let e of Reflect.ownKeys(t)) {
		if (!Object.getOwnPropertyDescriptor(n, e)?.enumerable) throw Error(`Unrecognized key: "${String(e)}"`);
		t[e] && r.push(e);
	}
	return r;
}
function En(e, t) {
	let n = {};
	return dn(n, e, Reflect.ownKeys(N(e))), function(e, t) {
		for (let n of Reflect.ownKeys(t)) {
			let r = Object.getOwnPropertyDescriptor(t, n);
			r.enumerable && (r.get ? ln(e, n, () => t[n]) : un(e, n, r.value));
		}
	}(n, t), n;
}
function er(e, t, n, r = "partial") {
	let i = t._zod.def.checks;
	if (i && i.length > 0) throw Error(`.${r}() cannot be used on object schemas containing refinements`);
	let a = n ? new Set(Tn(t, n)) : void 0, o = {};
	return dn(o, t, Reflect.ownKeys(N(t)), e && ((t, n) => a && !a.has(n) ? t : new e({
		type: "optional",
		innerType: t
	}))), xn(t, fn(t._zod.def, {
		shape: o,
		checks: []
	}));
}
function tr(e, t = 0) {
	if (e.aborted === !0) return !0;
	for (let n = t; n < e.issues.length; n++) if (e.issues[n]?.continue !== !0) return !0;
	return !1;
}
function nr(e, t = 0) {
	if (e.aborted === !0) return !0;
	for (let n = t; n < e.issues.length; n++) if (e.issues[n]?.continue === !1) return !0;
	return !1;
}
function rr(e, t) {
	return t.map((t) => {
		var n;
		return (n = t).path ?? (n.path = []), t.path.unshift(e), t;
	});
}
function ir(e) {
	return typeof e == "string" ? e : e?.message;
}
function ar(e) {
	let t = [];
	for (let n of e ?? []) {
		let e = n._zod.def;
		if (!/_(length|size)$|_equals$/.test(e.check)) break;
		let r = e.maximum ?? e.length ?? e.size;
		r >= 0 && t.push([r, n]);
	}
	return t;
}
function or(e, t, n) {
	var r;
	for (let i = t; i < e.length; i++) (r = e[i]).schema ?? (r.schema = n);
}
function sr(e, t, n) {
	var r;
	let i = e.inst?._zod?.traits;
	i?.has("$ZodType") && (i.has("$ZodCheck") ? (r = e).schema ?? (r.schema = e.inst) : e.schema = e.inst);
	let a = e.schema === e.inst ? void 0 : e.schema?._zod.def?.error, o = e.message ? e.message : ir(e.inst?._zod.def?.error?.(e)) ?? ir(a?.(e)) ?? ir(t?.error?.(e)) ?? ir(n.customError?.(e)) ?? ir(n.localeError?.(e)) ?? "Invalid input", s = {};
	for (let t of Object.keys(e)) t !== "inst" && t !== "schema" && t !== "continue" && t !== "input" && t !== "__proto__" && (s[t] = e[t]);
	return s.path ??= [], s.message = o, t?.reportInput && (s.input = e.input), s;
}
var cr = /[\uD800-\uDBFF]/;
function lr(e) {
	let t = e.length;
	if (!cr.test(e)) return t;
	let n = t;
	for (let r = 0; r < t - 1; r++) (e.charCodeAt(r) & 64512) == 55296 && (e.charCodeAt(r + 1) & 64512) == 56320 && (n--, r++);
	return n;
}
function ur(e) {
	return Array.isArray(e) ? "array" : typeof e == "string" ? "string" : "unknown";
}
function dr(e) {
	let t = typeof e;
	switch (t) {
		case "number": return Number.isNaN(e) ? "nan" : "number";
		case "object":
			if (e === null) return "null";
			if (Array.isArray(e)) return "array";
			if (e && Object.getPrototypeOf(e) !== Object.prototype && "constructor" in e && e.constructor) return e.constructor.name;
	}
	return t;
}
function fr(...e) {
	let [t, n, r] = e;
	return typeof t == "string" ? {
		message: t,
		code: "custom",
		input: n,
		inst: r
	} : { ...t };
}
function pr(e, t, n, r = !0) {
	return Object.defineProperty(e, t, {
		configurable: !0,
		writable: !0,
		enumerable: r,
		value: n
	}), n;
}
function mr(e, t, n) {
	return pr(e, t, n, !1);
}
/*@__NO_SIDE_EFFECTS__*/
function r(e, t) {
	for (let n in e) {
		let r = e[n];
		Object.defineProperty(t, n, {
			configurable: !0,
			enumerable: !0,
			get() {
				return pr(this, n, r(this));
			},
			set(e) {
				pr(this, n, e);
			}
		});
	}
	return t;
}
function gr(e, t, n) {
	Object.defineProperty(e, t, {
		configurable: !0,
		get() {
			return this == null ? n : pr(this, t, n.bind(this));
		},
		set(e) {
			pr(this, t, e);
		}
	});
}
var _r, vr = !1, yr = {
	configurable: !0,
	get() {
		vr = !0;
	}
};
function F(e, t, n) {
	let r = Object.getPrototypeOf(e._zod);
	t in r && _r !== e._zod ? _r = void 0 : (_r = e._zod, Object.defineProperty(r, t, {
		configurable: !0,
		get() {
			Object.defineProperty(this, t, yr);
			let e = vr;
			vr = !1;
			try {
				let r = n(this);
				return vr ? delete this[t] : Object.defineProperty(this, t, {
					configurable: !0,
					writable: !0,
					value: r
				}), vr ||= e, r;
			} catch (n) {
				throw delete this[t], vr ||= e, n;
			}
		},
		set(e) {
			Object.defineProperty(this, t, {
				configurable: !0,
				writable: !0,
				value: e
			});
		}
	}));
}
var br = "~constantCatch", 
// node_modules/zod/v4/core/core.js
xr, Sr = {
	value: void 0,
	enumerable: !1
}, Cr = "captureStackTrace" in Error ? Error : null;
/*@__NO_SIDE_EFFECTS__*/
function I(e, t, n, r) {
	function i(e) {
		this.def = e, this.constr = u, this.traits = /* @__PURE__ */ new Set();
	}
	i.prototype = {};
	let a = n, o = a && /* @__PURE__ */ new WeakSet();
	function s(n, r) {
		if (!n._zod) {
			Sr.value = new i(r);
			try {
				Object.defineProperty(n, "_zod", Sr);
			} finally {
				Sr.value = void 0;
			}
		} else if (n._zod.traits.has(e)) return;
		if (n._zod.traits.add(e), t(n, r), o) {
			let e = Object.getPrototypeOf(n), t = n._zod.constr.prototype, r = e;
			for (; r && r !== t;) r = Object.getPrototypeOf(r);
			let i = r ?? e;
			o.has(i) || (o.add(i), function(e, t) {
				for (let n in t) {
					let r = Object.getOwnPropertyDescriptor(t, n);
					r.get ? Object.defineProperty(e, n, {
						...r,
						enumerable: !1
					}) : gr(e, n, r.value);
				}
			}(i, a));
		}
		let s = u.prototype;
		for (let e in s) Object.prototype.hasOwnProperty.call(s, e) && (e in n || (n[e] = s[e].bind(n)));
	}
	let c = r?.Parent ?? Object;
	class l extends c {}
	function u(e) {
		let t = r?.Parent ? function(e) {
			let t = Cr;
			if (t) {
				let n = t.stackTraceLimit;
				if (typeof n == "number") {
					try {
						t.stackTraceLimit = 0;
					} catch {
						return Cr = null, new e();
					}
					try {
						return new e();
					} finally {
						t.stackTraceLimit = n;
					}
				}
			}
			return new e();
		}(l) : this;
		s(t, e);
		let n = t._zod.deferred;
		if (n) {
			for (let e of n) e();
			t._zod.deferred = void 0;
		}
		let i = globalThis.__zod_globalConfig?.postProcessor;
		return i && i(t), t;
	}
	return Object.defineProperty(l, "name", { value: e }), Object.defineProperty(u, "init", { value: s }), Object.defineProperty(u, Symbol.hasInstance, { value: (t) => r?.Parent && t instanceof r.Parent ? !0 : t?._zod?.traits?.has(e) }), Object.defineProperty(u, "name", { value: e }), u;
}
var wr = class extends Error {
	constructor() {
		super("Encountered Promise during synchronous parse. Use .parseAsync() instead.");
	}
}, Tr = class extends Error {
	constructor(e) {
		super(`Encountered unidirectional transform during encode: ${e}`), this.name = "ZodEncodeError";
	}
};
(xr = globalThis).__zod_globalConfig ?? (xr.__zod_globalConfig = {});
var Er = globalThis.__zod_globalConfig;
function ei(e) {
	return e && Object.assign(Er, e), Er;
}
var ti = {
	get: 
	// node_modules/zod/v4/core/errors.js
	function() {
		let e = this._zod;
		return e.message ??= JSON.stringify(e.def, nn, 2), e.message;
	},
	set: function(e) {
		this._zod.message = e;
	},
	enumerable: !0,
	configurable: !0
}, ni = {
	value: void 0,
	enumerable: !1
}, ri = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]), ii = /* @__PURE__ */ I("$ZodError", (e, t) => {
	e.name = "$ZodError", ni.value = t, Object.defineProperty(e, "issues", ni), ni.value = void 0, Object.defineProperty(e, "message", ti);
	let n = Object.getPrototypeOf(e);
	ri.has(n) || (ri.add(n), Object.defineProperty(n, "toString", {
		configurable: !0,
		enumerable: !1,
		get() {
			let e = () => this.message;
			return Object.defineProperty(this, "toString", {
				value: e,
				configurable: !0,
				writable: !0
			}), e;
		},
		set(e) {
			Object.defineProperty(this, "toString", {
				value: e,
				configurable: !0,
				writable: !0
			});
		}
	}));
});
function ai(e, t, n) {
	return Object.prototype.hasOwnProperty.call(e, t) || (t === "__proto__" ? Object.defineProperty(e, t, {
		value: n(),
		writable: !0,
		enumerable: !0,
		configurable: !0
	}) : e[t] = n()), e[t];
}
function oi(e, t = (e) => e.message) {
	let n = {}, r = [];
	for (let i of e.issues) i.path.length > 0 ? ai(n, i.path[0], () => []).push(t(i)) : r.push(t(i));
	return {
		formErrors: r,
		fieldErrors: n
	};
}
function si(e, t = (e) => e.message) {
	let n = { _errors: [] }, r = (e, i = []) => {
		for (let a of e.issues) if (a.code === "invalid_union" && a.errors.length) a.errors.map((e) => r({ issues: e }, [...i, ...a.path]));
		else if (a.code === "invalid_key") r({ issues: a.issues }, [...i, ...a.path]);
		else if (a.code === "invalid_element") r({ issues: a.issues }, [...i, ...a.path]);
		else {
			let e = [...i, ...a.path];
			if (e.length === 0) n._errors.push(t(a));
			else {
				let r = n, i = 0;
				for (; i < e.length;) {
					let n = e[i], o = i === e.length - 1;
					if (n === "_errors") {
						o && r._errors.push(t(a)), i++;
						continue;
					}
					Object.prototype.hasOwnProperty.call(r, n) || Object.defineProperty(r, n, {
						value: { _errors: [] },
						enumerable: !0,
						writable: !0,
						configurable: !0
					});
					let s = r[n];
					o && s._errors.push(t(a)), r = s, i++;
				}
			}
		}
	};
	return r(e), n;
}
// node_modules/zod/v4/core/parse.js
function ci(e, t) {
	return {
		callee: t?.callee ?? e,
		Err: t?.Err
	};
}
var li = (e) => {
	let t = (n, r, i, a) => {
		let o = i ? {
			...i,
			async: !1
		} : { async: !1 }, s = n._zod.run({
			value: r,
			issues: []
		}, o);
		if (s instanceof Promise) throw new wr();
		if (s.issues.length) {
			let n = new ((a?.Err) ?? e)(s.issues.map((e) => sr(e, o, ei())));
			throw mn(n, a?.callee ?? t), n;
		}
		return s.value;
	};
	return t;
}, ui = (e) => {
	let t = async (n, r, i, a) => {
		let o = i ? {
			...i,
			async: !0
		} : { async: !0 }, s = n._zod.run({
			value: r,
			issues: []
		}, o);
		if (s instanceof Promise && (s = await s), s.issues.length) {
			let n = new ((a?.Err) ?? e)(s.issues.map((e) => sr(e, o, ei())));
			throw mn(n, a?.callee ?? t), n;
		}
		return s.value;
	};
	return t;
}, di = (e) => (t, n, r) => {
	let i = r ? {
		...r,
		async: !1
	} : { async: !1 }, a = t._zod.run({
		value: n,
		issues: []
	}, i);
	if (a instanceof Promise) throw new wr();
	return a.issues.length ? fi(e, a.issues, i) : {
		success: !0,
		data: a.value
	};
};
function fi(e, t, n) {
	let r;
	return {
		success: !1,
		get error() {
			return r || (r = new e(t.map((e) => sr(e, n, ei()))), n = t = void 0), r;
		},
		set error(e) {
			r = e, n = t = void 0;
		}
	};
}
var pi = (e) => async (t, n, r) => {
	let i = r ? {
		...r,
		async: !0
	} : { async: !0 }, a = t._zod.run({
		value: n,
		issues: []
	}, i);
	return a instanceof Promise && (a = await a), a.issues.length ? fi(e, a.issues, i) : {
		success: !0,
		data: a.value
	};
}, mi = /* @__PURE__ */ Symbol.for("zod.compile.invalid"), hi = /* @__PURE__ */ Symbol.for("zod.compile.fallback"), gi = ((e, t, n) => {
	let r = e._zod.bag.validator;
	if (r !== void 0) {
		if (r(t) !== mi) return !0;
		if (r.definite === !0 && n === void 0) return !1;
	}
	return function(e, t, n) {
		let r = n ? {
			...n,
			async: !1,
			abortEarly: !0
		} : {
			async: !1,
			abortEarly: !0
		}, i = e._zod.bag.fallbackRun, a;
		if (i ? (r[hi] = !0, a = i({
			value: t,
			issues: []
		}, r)) : a = e._zod.run({
			value: t,
			issues: []
		}, r), a instanceof Promise) throw new wr();
		return a.issues.length === 0;
	}(e, t, n);
}), _i = async (e, t, n) => {
	let r = n ? {
		...n,
		async: !0,
		abortEarly: !0
	} : {
		async: !0,
		abortEarly: !0
	}, i = e._zod.run({
		value: t,
		issues: []
	}, r);
	return i instanceof Promise && (i = await i), i.issues.length === 0;
}, vi = (e) => {
	let t = li(e), n = (e, r, i, a) => {
		let o = i ? {
			...i,
			direction: "backward"
		} : { direction: "backward" };
		return t(e, r, o, ci(n, a));
	};
	return n;
}, yi = (e) => {
	let t = li(e), n = (e, r, i, a) => t(e, r, i, ci(n, a));
	return n;
}, bi = (e) => {
	let t = ui(e), n = async (e, r, i, a) => {
		let o = i ? {
			...i,
			direction: "backward"
		} : { direction: "backward" };
		return await t(e, r, o, ci(n, a));
	};
	return n;
}, xi = (e) => {
	let t = ui(e), n = async (e, r, i, a) => await t(e, r, i, ci(n, a));
	return n;
}, 
// node_modules/zod/v4/core/regexes.js
Si = /^[cC][0-9a-z]{6,}$/, Ci = /^[0-9a-z]+$/, wi = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/, Ti = /^[0-9a-vA-V]{20}$/, Ei = /^[A-Za-z0-9]{27}$/, ea = /^[a-zA-Z0-9_-]{21}$/, ta = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/, na = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/, ra = (e) => e ? RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${e}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`) : /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/, ia = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/, aa = "^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$", oa = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/, sa = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/, ca = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/, la = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/, ua = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/, da = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/, fa = /^https?$/, pa = /^\+[1-9]\d{6,14}$/, ma = "(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))", ha = /*@__PURE__*/ function(e) {
	return RegExp(`^${e}$`);
}(ma);
function ga(e) {
	let t = "(?:[01]\\d|2[0-3]):[0-5]\\d";
	return typeof e.precision == "number" ? e.precision === -1 ? `${t}` : e.precision === 0 ? `${t}:[0-5]\\d` : `${t}:[0-5]\\d\\.\\d{${e.precision}}` : e.seconds ? `${t}:[0-5]\\d(?:\\.\\d+)?` : `${t}(?::[0-5]\\d(?:\\.\\d+)?)?`;
}
var _a = /^[\s\S]{0,}$/, va = /^-?\d+$/, ya = /^-?\d+(?:\.\d+)?$/, ba = /^(?:true|false)$/i, xa = /^null$/i, Sa = /^undefined$/i, Ca = /^[^A-Z]*$/, wa = /^[^a-z]*$/, 
// node_modules/zod/v4/core/checks.js
Ta = /*@__PURE__*/ I("$ZodCheck", (e, t) => {
	var n;
	e._zod ??= {}, e._zod.def = t, (n = e._zod).onattach ?? (n.onattach = []);
}), Ea = (e) => {
	let t = e.value;
	return t != null && t.length !== void 0;
}, eo = {
	number: "number",
	bigint: "bigint",
	object: "date"
}, to = /*@__PURE__*/ I("$ZodCheckLessThan", (e, t) => {
	Ta.init(e, t);
	let n = eo[typeof t.value];
	e._zod.check = (r) => {
		(t.inclusive ? r.value <= t.value : r.value < t.value) || r.issues.push({
			origin: eo[typeof r.value] ?? n,
			code: "too_big",
			maximum: typeof t.value == "object" ? t.value.getTime() : t.value,
			input: r.value,
			inclusive: t.inclusive,
			inst: e,
			continue: !t.abort
		});
	};
}), no = /*@__PURE__*/ I("$ZodCheckGreaterThan", (e, t) => {
	Ta.init(e, t);
	let n = eo[typeof t.value];
	e._zod.check = (r) => {
		(t.inclusive ? r.value >= t.value : r.value > t.value) || r.issues.push({
			origin: eo[typeof r.value] ?? n,
			code: "too_small",
			minimum: typeof t.value == "object" ? t.value.getTime() : t.value,
			input: r.value,
			inclusive: t.inclusive,
			inst: e,
			continue: !t.abort
		});
	};
}), ro = /*@__PURE__*/ I("$ZodCheckMultipleOf", (e, t) => {
	Ta.init(e, t), e._zod.check = (n) => {
		if (typeof n.value != typeof t.value) throw Error("Cannot mix number and bigint in multiple_of check.");
		(typeof n.value == "bigint" ? t.value !== BigInt(0) && n.value % t.value === BigInt(0) : function(e, t) {
			let n = e / t, r = Math.round(n), i = 4 * 2 ** -52 * Math.max(Math.abs(n), 1);
			return Math.abs(n - r) < i ? 0 : n - r;
		}(n.value, t.value) === 0) || n.issues.push({
			origin: typeof n.value,
			code: "not_multiple_of",
			divisor: t.value,
			input: n.value,
			inst: e,
			continue: !t.abort
		});
	};
}), io = /*@__PURE__*/ I("$ZodCheckNumberFormat", (e, t) => {
	Ta.init(e, t), t.format = t.format || "float64";
	let n = t.format?.includes("int"), r = n ? "int" : "number", [i, a] = Cn[t.format];
	e._zod.check = (o) => {
		let s = o.value;
		if (n) {
			if (!Number.isInteger(s)) {
				o.issues.push({
					expected: r,
					format: t.format,
					code: "invalid_type",
					continue: !1,
					input: s,
					inst: e
				});
				return;
			}
			if (!Number.isSafeInteger(s)) {
				s > 0 ? o.issues.push({
					input: s,
					code: "too_big",
					maximum: 2 ** 53 - 1,
					note: "Integers must be within the safe integer range.",
					inst: e,
					origin: r,
					inclusive: !0,
					continue: !t.abort
				}) : o.issues.push({
					input: s,
					code: "too_small",
					minimum: -(2 ** 53 - 1),
					note: "Integers must be within the safe integer range.",
					inst: e,
					origin: r,
					inclusive: !0,
					continue: !t.abort
				});
				return;
			}
		}
		s < i && o.issues.push({
			origin: "number",
			input: s,
			code: "too_small",
			minimum: i,
			inclusive: !0,
			inst: e,
			continue: !t.abort
		}), s > a && o.issues.push({
			origin: "number",
			input: s,
			code: "too_big",
			maximum: a,
			inclusive: !0,
			inst: e,
			continue: !t.abort
		});
	};
}), ao = /*@__PURE__*/ I("$ZodCheckMaxLength", (e, t) => {
	var n;
	Ta.init(e, t), (n = e._zod.def).when ?? (n.when = Ea), e._zod.check = (n) => {
		let r = n.value, i = r.length;
		if ((typeof r == "string" && i > t.maximum ? lr(r) : i) <= t.maximum) return;
		let a = ur(r);
		n.issues.push({
			origin: a,
			code: "too_big",
			maximum: t.maximum,
			inclusive: !0,
			input: r,
			inst: e,
			continue: !t.abort
		});
	};
}), oo = /*@__PURE__*/ I("$ZodCheckMinLength", (e, t) => {
	var n;
	Ta.init(e, t), (n = e._zod.def).when ?? (n.when = Ea), e._zod.check = (n) => {
		let r = n.value, i = r.length;
		if ((typeof r == "string" && i >= t.minimum && i < t.minimum * 2 ? lr(r) : i) >= t.minimum) return;
		let a = ur(r);
		n.issues.push({
			origin: a,
			code: "too_small",
			minimum: t.minimum,
			inclusive: !0,
			input: r,
			inst: e,
			continue: !t.abort
		});
	};
}), so = /*@__PURE__*/ I("$ZodCheckLengthEquals", (e, t) => {
	var n;
	Ta.init(e, t), (n = e._zod.def).when ?? (n.when = Ea), e._zod.check = (n) => {
		let r = n.value, i = r.length, a = typeof r == "string" && i >= t.length && i <= t.length * 2 ? lr(r) : i;
		if (a === t.length) return;
		let o = ur(r), s = a > t.length;
		n.issues.push({
			origin: o,
			...s ? {
				code: "too_big",
				maximum: t.length
			} : {
				code: "too_small",
				minimum: t.length
			},
			inclusive: !0,
			exact: !0,
			input: n.value,
			inst: e,
			continue: !t.abort
		});
	};
}), co = /*@__PURE__*/ I("$ZodCheckStringFormat", (e, t) => {
	var n, r;
	Ta.init(e, t), t.pattern ? (n = e._zod).check ?? (n.check = (n) => {
		t.pattern.lastIndex = 0, t.pattern.test(n.value) || n.issues.push({
			origin: "string",
			code: "invalid_format",
			format: t.format,
			input: n.value,
			...t.pattern ? { pattern: t.pattern.toString() } : {},
			inst: e,
			continue: !t.abort
		});
	}) : (r = e._zod).check ?? (r.check = () => {});
}), lo = /*@__PURE__*/ I("$ZodCheckRegex", (e, t) => {
	co.init(e, t), e._zod.check = (n) => {
		t.pattern.lastIndex = 0, t.pattern.test(n.value) || n.issues.push({
			origin: "string",
			code: "invalid_format",
			format: "regex",
			input: n.value,
			pattern: t.pattern.toString(),
			inst: e,
			continue: !t.abort
		});
	};
}), uo = /*@__PURE__*/ I("$ZodCheckLowerCase", (e, t) => {
	t.pattern ??= Ca, co.init(e, t);
}), fo = /*@__PURE__*/ I("$ZodCheckUpperCase", (e, t) => {
	t.pattern ??= wa, co.init(e, t);
}), po = /*@__PURE__*/ I("$ZodCheckIncludes", (e, t) => {
	Ta.init(e, t);
	let n = bn(t.includes);
	t.pattern = new RegExp(typeof t.position == "number" ? `^.{${t.position},}${n}` : n), e._zod.check = (n) => {
		n.value.includes(t.includes, t.position) || n.issues.push({
			origin: "string",
			code: "invalid_format",
			format: "includes",
			includes: t.includes,
			input: n.value,
			inst: e,
			continue: !t.abort
		});
	};
}), mo = /*@__PURE__*/ I("$ZodCheckStartsWith", (e, t) => {
	Ta.init(e, t);
	let n = RegExp(`^${bn(t.prefix)}.*`);
	t.pattern ??= n, e._zod.check = (n) => {
		n.value.startsWith(t.prefix) || n.issues.push({
			origin: "string",
			code: "invalid_format",
			format: "starts_with",
			prefix: t.prefix,
			input: n.value,
			inst: e,
			continue: !t.abort
		});
	};
}), ho = /*@__PURE__*/ I("$ZodCheckEndsWith", (e, t) => {
	Ta.init(e, t);
	let n = RegExp(`.*${bn(t.suffix)}$`);
	t.pattern ??= n, e._zod.check = (n) => {
		n.value.endsWith(t.suffix) || n.issues.push({
			origin: "string",
			code: "invalid_format",
			format: "ends_with",
			suffix: t.suffix,
			input: n.value,
			inst: e,
			continue: !t.abort
		});
	};
}), go = /*@__PURE__*/ I("$ZodCheckOverwrite", (e, t) => {
	Ta.init(e, t), e._zod.check = (e) => {
		e.value = t.tx(e.value);
	};
}), 
// node_modules/zod/v4/core/doc.js
_o = class {
	constructor(e = [], t = {}) {
		this.content = [], this.indent = 0, this.args = e, this.closed = t;
	}
	indented(e) {
		this.indent += 1;
		try {
			e(this);
		} finally {
			--this.indent;
		}
	}
	write(e) {
		if (typeof e == "function") {
			e(this, { execution: "sync" }), e(this, { execution: "async" });
			return;
		}
		let t = e.split("\n").filter((e) => e), n = Math.min(...t.map((e) => e.length - e.trimStart().length)), r = t.map((e) => e.slice(n)).map((e) => " ".repeat(this.indent * 2) + e);
		for (let e of r) this.content.push(e);
	}
	compile() {
		let e = Function, t = this?.content ?? [""];
		return new e(...Object.keys(this.closed), `return function (${this.args.join(", ")}) {
${t.join("\n")}
};`)(...Object.values(this.closed));
	}
}, 
// node_modules/zod/v4/core/versions.js
vo = {
	major: 4,
	minor: 6,
	patch: 6
}, 
// node_modules/zod/v4/core/schemas.js
yo = /*@__PURE__*/ I("$ZodType", (e, t) => {
	var n;
	e ??= {}, e._zod.def = t, e._zod.bag = e._zod.bag || {}, e._zod.version = vo;
	let r = e._zod.def.checks, i = e._zod.traits.has("$ZodCheck") ? [e, ...r ?? []] : r?.length ? [...r] : [];
	for (let t of i) for (let n of t._zod.onattach) n(e);
	if (i.length === 0) (n = e._zod).deferred ?? (n.deferred = []), e._zod.deferred?.push(() => {
		e._zod.run = e._zod.parse;
	});
	else {
		let t = (t, n, r) => {
			if (t.memo) return t;
			let i = tr(t), a;
			for (let o of n) {
				if (o._zod.def.when) {
					if (nr(t) || !o._zod.def.when(t)) continue;
				} else if (i) continue;
				let n = t.issues.length, s = o._zod.check(t);
				if (s instanceof Promise && r?.async === !1) throw new wr();
				if (a || s instanceof Promise) a = (a ?? Promise.resolve()).then(async () => {
					await s, t.issues.length !== n && (or(t.issues, n, e), i ||= tr(t, n));
				});
				else {
					if (t.issues.length === n) continue;
					or(t.issues, n, e), i ||= tr(t, n);
				}
			}
			return a ? a.then(() => t) : t;
		}, n = (n, r, a) => {
			if (tr(n)) return n.aborted = !0, n;
			let o = t(r, i, a);
			if (o instanceof Promise) {
				if (a.async === !1) throw new wr();
				return o.then((t) => e._zod.parse(t, a));
			}
			return e._zod.parse(o, a);
		};
		e._zod.run = (r, a) => {
			if (a.skipChecks) return e._zod.parse(r, a);
			if (a.direction === "backward") {
				let t = e._zod.parse({
					value: r.value,
					issues: []
				}, {
					...a,
					skipChecks: !0
				});
				return t instanceof Promise ? t.then((e) => n(e, r, a)) : n(t, r, a);
			}
			let o = e._zod.parse(r, a);
			if (o instanceof Promise) {
				if (a.async === !1) throw new wr();
				return o.then((e) => t(e, i, a));
			}
			return t(o, i, a);
		};
	}
}, {
	get "~standard"() {
		return mr(this, "~standard", So(this));
	},
	set "~standard"(e) {
		pr(this, "~standard", e);
	}
}), bo = (e, t) => e.issues.length ? { issues: e.issues.map((e) => sr(e, t, ei())) } : { value: e.value };
async function xo(e, t) {
	let n = { async: !0 };
	return bo(await e._zod.run({
		value: t,
		issues: []
	}, n), n);
}
function So(e) {
	return {
		validate: (t) => {
			let n = { async: !1 };
			try {
				let r = e._zod.run({
					value: t,
					issues: []
				}, n);
				if (!(r instanceof Promise)) return bo(r, n);
			} catch {}
			return xo(e, t);
		},
		vendor: "zod",
		version: 1
	};
}
var Co = /*@__PURE__*/ I("$ZodString", (e, t) => {
	yo.init(e, t), e._zod.pattern = t.pattern ?? _a, e._zod.parse = (n, r) => {
		if (t.coerce) try {
			n.value = String(n.value);
		} catch {}
		return typeof n.value == "string" || n.issues.push({
			expected: "string",
			code: "invalid_type",
			input: n.value,
			inst: e
		}), n;
	};
}), L = /*@__PURE__*/ I("$ZodStringFormat", (e, t) => {
	co.init(e, t), Co.init(e, t);
}), wo = /*@__PURE__*/ I("$ZodGUID", (e, t) => {
	t.pattern ??= na, L.init(e, t);
}), To = /*@__PURE__*/ I("$ZodUUID", (e, t) => {
	if (t.version) {
		let e = {
			v1: 1,
			v2: 2,
			v3: 3,
			v4: 4,
			v5: 5,
			v6: 6,
			v7: 7,
			v8: 8
		}[t.version];
		if (e === void 0) throw Error(`Invalid UUID version: "${t.version}"`);
		t.pattern ??= ra(e);
	} else t.pattern ??= ra();
	L.init(e, t);
}), Eo = /*@__PURE__*/ I("$ZodEmail", (e, t) => {
	t.pattern ??= ia, L.init(e, t);
});
function es(e) {
	try {
		return typeof URL < "u" && typeof URL.canParse == "function" ? URL.canParse(e) : (new URL(e), !0);
	} catch {
		return !1;
	}
}
function ts(e, t) {
	return !("normalize" in t) && !("hostname" in t) && !("protocol" in t) ? es(e) || 2 : function(e, t) {
		if (!t.normalize && t.protocol?.source === fa.source && !/^https?:\/\//i.test(e)) return 1;
		try {
			if (typeof URL < "u") {
				let t = URL;
				if (typeof t.parse == "function") return t.parse(e) ?? 2;
			}
			return new URL(e);
		} catch {
			return 2;
		}
	}(e, t);
}
var ns = /[\t\n\r]/g;
function rs(e) {
	return e.replace(ns, "");
}
function is(e, t) {
	return t.lastIndex = 0, t.test(e.hostname);
}
function as(e, t) {
	return t.lastIndex = 0, t.test(e.protocol.endsWith(":") ? e.protocol.slice(0, -1) : e.protocol);
}
var os = /*@__PURE__*/ I("$ZodURL", (e, t) => {
	L.init(e, t), e._zod.check = (n) => {
		try {
			let r = n.value.trim(), i = ts(r, t);
			if (i === 1) {
				n.issues.push({
					code: "invalid_format",
					format: "url",
					note: "Invalid URL format",
					input: n.value,
					inst: e,
					continue: !t.abort
				});
				return;
			}
			if (i === 2) {
				n.issues.push({
					code: "invalid_format",
					format: "url",
					input: n.value,
					inst: e,
					continue: !t.abort
				});
				return;
			}
			if (i === !0) {
				n.value = rs(r);
				return;
			}
			t.hostname && !is(i, t.hostname) && n.issues.push({
				code: "invalid_format",
				format: "url",
				note: "Invalid hostname",
				pattern: t.hostname.source,
				input: n.value,
				inst: e,
				continue: !t.abort
			}), t.protocol && !as(i, t.protocol) && n.issues.push({
				code: "invalid_format",
				format: "url",
				note: "Invalid protocol",
				pattern: t.protocol.source,
				input: n.value,
				inst: e,
				continue: !t.abort
			}), n.value = t.normalize ? i.href : rs(r);
		} catch {
			n.issues.push({
				code: "invalid_format",
				format: "url",
				input: n.value,
				inst: e,
				continue: !t.abort
			});
		}
	};
}), ss = /*@__PURE__*/ I("$ZodEmoji", (e, t) => {
	t.pattern ??= new RegExp(aa, "u"), L.init(e, t);
}), cs = /*@__PURE__*/ I("$ZodNanoID", (e, t) => {
	if (t.length !== void 0 && (!Number.isInteger(t.length) || t.length < 1)) throw Error(`Invalid nanoid length: ${t.length}`);
	t.pattern ??= t.length === void 0 ? ea : function(e) {
		return RegExp(`^[a-zA-Z0-9_-]{${e}}$`);
	}(t.length), L.init(e, t);
}), ls = /*@__PURE__*/ I("$ZodCUID", (e, t) => {
	t.pattern ??= Si, L.init(e, t);
}), us = /*@__PURE__*/ I("$ZodCUID2", (e, t) => {
	t.pattern ??= Ci, L.init(e, t);
}), ds = /*@__PURE__*/ I("$ZodULID", (e, t) => {
	t.pattern ??= wi, L.init(e, t);
}), fs = /*@__PURE__*/ I("$ZodXID", (e, t) => {
	t.pattern ??= Ti, L.init(e, t);
}), ps = /*@__PURE__*/ I("$ZodKSUID", (e, t) => {
	t.pattern ??= Ei, L.init(e, t);
}), ms = /*@__PURE__*/ I("$ZodISODateTime", (e, t) => {
	t.pattern ??= function(e) {
		let t = ["Z"];
		e.offset && t.push("([+-](?:[01]\\d|2[0-3]):[0-5]\\d)");
		let n = `${ga({
			precision: e.precision,
			seconds: !0
		})}(?:${t.join("|")})`, r = e.local ? `${n}|${ga({ precision: e.precision })}` : n;
		return RegExp(`^${ma}T(?:${r})$`);
	}(t), L.init(e, t);
}), hs = /*@__PURE__*/ I("$ZodISODate", (e, t) => {
	t.pattern ??= ha, L.init(e, t);
}), gs = /*@__PURE__*/ I("$ZodISOTime", (e, t) => {
	t.pattern ??= function(e) {
		return RegExp(`^${ga(e)}$`);
	}(t), L.init(e, t);
}), _s = /*@__PURE__*/ I("$ZodISODuration", (e, t) => {
	t.pattern ??= ta, L.init(e, t);
}), vs = /*@__PURE__*/ I("$ZodIPv4", (e, t) => {
	t.pattern ??= oa, L.init(e, t);
}), ys = /^[0-9a-fA-F:.]+$/;
function bs(e) {
	return ys.test(e) ? es(`http://[${e}]`) : !1;
}
var xs = /*@__PURE__*/ I("$ZodIPv6", (e, t) => {
	t.pattern ??= sa, L.init(e, t), e._zod.check = (n) => {
		bs(n.value) || n.issues.push({
			code: "invalid_format",
			format: "ipv6",
			input: n.value,
			inst: e,
			continue: !t.abort
		});
	};
}), Ss = /*@__PURE__*/ I("$ZodCIDRv4", (e, t) => {
	t.pattern ??= ca, L.init(e, t);
}), Cs = /*@__PURE__*/ I("$ZodCIDRv6", (e, t) => {
	t.pattern ??= la, L.init(e, t), e._zod.check = (n) => {
		(function(e) {
			let t = e.split("/");
			if (t.length !== 2) return !1;
			let [n, r] = t;
			if (!r) return !1;
			let i = Number(r);
			return `${i}` !== r || i < 0 || i > 128 ? !1 : bs(n);
		})(n.value) || n.issues.push({
			code: "invalid_format",
			format: "cidrv6",
			input: n.value,
			inst: e,
			continue: !t.abort
		});
	};
});
function ws(e) {
	if (e === "") return !0;
	if (/\s/.test(e) || e.length % 4 != 0) return !1;
	try {
		return atob(e), !0;
	} catch {
		return !1;
	}
}
var Ts = /^[0-9a-zA-Z+/]*={0,2}$/, Es = /*@__PURE__*/ I("$ZodBase64", (e, t) => {
	t.pattern ??= Ts, L.init(e, t), e._zod.check = (n) => {
		ws(n.value) || n.issues.push({
			code: "invalid_format",
			format: "base64",
			input: n.value,
			inst: e,
			continue: !t.abort
		});
	};
}), ec = /^[A-Za-z0-9_-]*$/, tc = /*@__PURE__*/ I("$ZodBase64URL", (e, t) => {
	t.pattern ??= ec, L.init(e, t), e._zod.check = (n) => {
		(function(e) {
			if (!ec.test(e)) return !1;
			let t = e.replace(/[-_]/g, (e) => e === "-" ? "+" : "/");
			return ws(t.padEnd(Math.ceil(t.length / 4) * 4, "="));
		})(n.value) || n.issues.push({
			code: "invalid_format",
			format: "base64url",
			input: n.value,
			inst: e,
			continue: !t.abort
		});
	};
}), nc = /*@__PURE__*/ I("$ZodE164", (e, t) => {
	t.pattern ??= pa, L.init(e, t);
});
function rc(e, t = null) {
	try {
		let n = e.split(".");
		if (n.length !== 3) return !1;
		let [r] = n;
		if (!r) return !1;
		let i = JSON.parse(atob(r));
		return !("typ" in i && i?.typ !== "JWT" || !i.alg || t && (!("alg" in i) || i.alg !== t));
	} catch {
		return !1;
	}
}
var ic = /*@__PURE__*/ I("$ZodJWT", (e, t) => {
	L.init(e, t), e._zod.check = (n) => {
		rc(n.value, t.alg) || n.issues.push({
			code: "invalid_format",
			format: "jwt",
			input: n.value,
			inst: e,
			continue: !t.abort
		});
	};
}), ac = /*@__PURE__*/ I("$ZodNumber", (e, t) => {
	yo.init(e, t), e._zod.pattern = ya, e._zod.parse = (n, r) => {
		if (t.coerce) try {
			n.value = Number(n.value);
		} catch {}
		let i = n.value;
		if (typeof i == "number" && !Number.isNaN(i) && Number.isFinite(i)) return n;
		let a = typeof i == "number" ? Number.isNaN(i) ? "NaN" : Number.isFinite(i) ? void 0 : String(i) : void 0;
		return n.issues.push({
			expected: "number",
			code: "invalid_type",
			input: i,
			inst: e,
			...a ? { received: a } : {}
		}), n;
	};
}), oc = /*@__PURE__*/ I("$ZodNumberFormat", (e, t) => {
	io.init(e, t), ac.init(e, t);
}), sc = /*@__PURE__*/ I("$ZodBoolean", (e, t) => {
	yo.init(e, t), e._zod.pattern = ba, e._zod.parse = (n, r) => {
		if (t.coerce) try {
			n.value = !!n.value;
		} catch {}
		let i = n.value;
		return typeof i == "boolean" || n.issues.push({
			expected: "boolean",
			code: "invalid_type",
			input: i,
			inst: e
		}), n;
	};
}), cc = /*@__PURE__*/ I("$ZodUndefined", (e, t) => {
	yo.init(e, t), e._zod.pattern = Sa, e._zod.values = /* @__PURE__ */ new Set([void 0]), e._zod.parse = (t, n) => {
		let r = t.value;
		return r === void 0 || t.issues.push({
			expected: "undefined",
			code: "invalid_type",
			input: r,
			inst: e
		}), t;
	};
}), lc = /*@__PURE__*/ I("$ZodNull", (e, t) => {
	yo.init(e, t), e._zod.pattern = xa, e._zod.values = /* @__PURE__ */ new Set([null]), e._zod.parse = (t, n) => {
		let r = t.value;
		return r === null || t.issues.push({
			expected: "null",
			code: "invalid_type",
			input: r,
			inst: e
		}), t;
	};
}), uc = /*@__PURE__*/ I("$ZodUnknown", (e, t) => {
	yo.init(e, t), e._zod.parse = (e) => e;
}), dc = /*@__PURE__*/ I("$ZodNever", (e, t) => {
	yo.init(e, t), e._zod.parse = (t, n) => (t.issues.push({
		expected: "never",
		code: "invalid_type",
		input: t.value,
		inst: e
	}), t);
}), fc = (e) => Array.isArray(e) ? e.length : -1;
function pc(e, t, n) {
	e.issues.length && t.issues.push(...rr(n, e.issues)), t.value[n] = e.value;
}
var mc = /*@__PURE__*/ I("$ZodArray", (e, t) => {
	yo.init(e, t);
	let n = Er.memoizer;
	n?.attach(e), e._zod.parse = (r, i) => {
		let a = r.value;
		if (!Array.isArray(a)) return r.issues.push({
			expected: "array",
			code: "invalid_type",
			input: a,
			inst: e
		}), r;
		r.value = n ? n.alloc(e, r, Array(a.length), i) : Array(a.length);
		let o = [], s = i?.abortEarly;
		for (let e = 0; e < a.length; e++) {
			let n = a[e], c = t.element._zod.run({
				value: n,
				issues: []
			}, i);
			if (c instanceof Promise) o.push(c.then((t) => pc(t, r, e)));
			else if (pc(c, r, e), s && c.issues.length !== 0 && tr(c)) break;
		}
		return o.length ? Promise.all(o).then(() => r) : r;
	}, function(e, t) {
		let n = ar(e._zod.def.checks);
		if (!n.length) return;
		let r = Math.min(...n.map((e) => e[0])), i = e._zod.parse;
		e._zod.parse = (n, a) => {
			let o = t(n.value);
			if (o > r && !a?.skipChecks && a?.direction !== "backward") {
				for (let [t, r] of ar(e._zod.def.checks)) if (o > t && r._zod.def.when(n)) {
					let t = n.issues.length;
					return r._zod.check(n), n.issues[t].continue = !1, or(n.issues, t, e), n;
				}
			}
			return i(n, a);
		};
	}(e, fc);
});
function hc(e, t, n, r, i, a) {
	let o = n in r, s = a === "optional";
	if (o || !s || i !== "optional") {
		if (e.issues.length) {
			if (i !== void 0 && s && !o) return;
			t.issues.push(...rr(n, e.issues));
		}
		!o && i === void 0 ? e.issues.length || t.issues.push({
			code: "invalid_type",
			expected: "nonoptional",
			input: void 0,
			path: [n]
		}) : e.value === void 0 ? (o || i === "defaulted" && !s) && (t.value[n] = void 0) : t.value[n] = e.value;
	}
}
var gc = [];
function _c(e) {
	let t = Object.keys(e.shape), n = Object.getOwnPropertySymbols(e.shape), r = n.length ? n : gc, i = r.length ? [...t, ...r] : t;
	for (let t of i) if (!e.shape?.[t]?._zod?.traits?.has("$ZodType")) throw Error(`Invalid element at key "${String(t)}": expected a Zod schema`);
	let a = function(e) {
		return Object.keys(e).filter((t) => e[t]._zod.optin !== void 0 && e[t]._zod.optout === "optional");
	}(e.shape);
	return {
		...e,
		allKeys: i,
		symbolKeys: r,
		keySet: new Set(t),
		numKeys: t.length,
		optionalKeys: new Set(a)
	};
}
function vc(e, t, n, r, i, a, o) {
	let s = [], c = i.keySet, l = i.catchall._zod, u = l.def.type, d = l.optin, f = l.optout, p = 0;
	for (let i in t) {
		if (o && n.issues.length !== p) {
			if (tr(n, p)) break;
			p = n.issues.length;
		}
		if (c.has(i)) continue;
		if (i === "__proto__") {
			u === "never" && s.push(i);
			continue;
		}
		if (u === "never") {
			s.push(i);
			continue;
		}
		let a = l.run({
			value: t[i],
			issues: []
		}, r);
		a instanceof Promise ? e.push(a.then((e) => hc(e, n, i, t, d, f))) : hc(a, n, i, t, d, f);
	}
	return s.length && n.issues.push({
		code: "unrecognized_keys",
		keys: s,
		input: t,
		inst: a,
		continue: !0
	}), e.length ? Promise.all(e).then(() => n) : n;
}
var yc = /*@__PURE__*/ I("$ZodObject", (e, t) => {
	yo.init(e, t);
	let n = Object.getOwnPropertyDescriptor(t, "shape"), r = n?.get ? n.get.raw : t.shape ?? {};
	if (r) {
		let e = () => {
			let n = { ...r };
			return Object.defineProperty(t, "shape", { value: n }), e.raw = n, n;
		};
		e.raw = r, Object.defineProperty(t, "shape", { get: e });
	}
	let i = an(() => _c(t));
	F(e, "propValues", (e) => {
		let t = e.def.shape, n = {};
		for (let e in t) {
			let r = t[e]._zod;
			if (r.values) {
				Object.prototype.hasOwnProperty.call(n, e) || sn(n, e, /* @__PURE__ */ new Set());
				for (let t of r.values) n[e].add(t);
				r.optin !== void 0 && n[e].add(void 0);
			}
		}
		return n;
	});
	let a = hn, o = t.catchall, s, c = Er.memoizer;
	c?.attach(e), e._zod.parse = (t, n) => {
		s ??= i.value;
		let r = t.value;
		if (!a(r)) return t.issues.push({
			expected: "object",
			code: "invalid_type",
			input: r,
			inst: e
		}), t;
		t.value = c ? c.alloc(e, t, {}, n) : {};
		let l = [], u = s.shape, d = n?.abortEarly, f = t.issues.length;
		for (let e of s.allKeys) {
			if (d && t.issues.length !== f) {
				if (tr(t, f)) break;
				f = t.issues.length;
			}
			if (e === "__proto__") continue;
			let i = u[e], a = i._zod.optin, o = i._zod.optout, s = i._zod.run({
				value: r[e],
				issues: []
			}, n);
			s instanceof Promise ? l.push(s.then((n) => hc(n, t, e, r, a, o))) : hc(s, t, e, r, a, o);
		}
		return o ? vc(l, r, t, n, i.value, e, d === !0) : l.length ? Promise.all(l).then(() => t) : t;
	};
}), bc = /*@__PURE__*/ I("$ZodObjectJIT", (e, t) => {
	yc.init(e, t);
	let n = e._zod.parse, r = an(() => _c(t)), i = Er.memoizer, a = (t) => {
		let n = r.value, a = n.symbolKeys, o = new _o(["payload", "ctx"], {
			shape: t,
			inst: e,
			memo: i,
			syms: a
		}), s = (e) => `shape[${e}]._zod.run({ value: input[${e}], issues: [] }, ctx)`, c = (e, t) => `
          let ${e}_ab = false;
          for (let i = 0; i < ${e}.issues.length; i++) {
            const iss = ${e}.issues[i];
            iss.path = iss.path ? [${t}, ...iss.path] : [${t}];
            payload.issues.push(iss);
            if (iss.continue !== true) ${e}_ab = true;
          }
          if (${e}_ab && ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }`;
		o.write("const input = payload.value;");
		let l = Object.create(null), u = 0;
		for (let e of n.allKeys) l[e] = `key_${u++}`;
		o.write(i ? "const newResult = memo.alloc(inst, payload, {}, ctx);" : "const newResult = {};");
		for (let e of n.allKeys) {
			if (e === "__proto__") continue;
			let n = l[e], r = typeof e == "symbol" ? `syms[${a.indexOf(e)}]` : pn(e), i = `${r} in input`, u = t[e], d = u?._zod?.optin, f = d !== void 0, p = u?._zod?.optout === "optional";
			if (o.write(`const ${n} = ${s(r)};`), f && p) {
				let e = d === "optional" ? `${n}_present` : `${n}.value !== undefined || ${n}_present`;
				o.write(`
        const ${n}_present = ${i};
        if (!${n}.issues.length || ${n}_present) {
          if (${n}.issues.length) {${c(n, r)}
          }

          if (${e}) {
            newResult[${r}] = ${n}.value;
          }
        }

      `);
			} else f ? (o.write(`
        if (${n}.issues.length) {${c(n, r)}
        }
      `), d === "defaulted" ? o.write(`newResult[${r}] = ${n}.value;`) : o.write(`
        if (${n}.value !== undefined || ${i}) {
          newResult[${r}] = ${n}.value;
        }
      `)) : o.write(`
        const ${n}_present = ${i};
        if (${n}.issues.length) {${c(n, r)}
        }
        if (!${n}_present && !${n}.issues.length) {
          payload.issues.push({
            code: "invalid_type",
            expected: "nonoptional",
            input: undefined,
            path: [${r}]
          });
          if (ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }
        }

        if (${n}_present) {
          newResult[${r}] = ${n}.value;
        }

      `);
		}
		return o.write("payload.value = newResult;"), o.write("return payload;"), o.compile();
	}, o, s = hn, c = !Er.jitless, l = c && gn.value, u = t.catchall, d;
	e._zod.parse = (i, f) => {
		d ??= r.value;
		let p = i.value;
		return s(p) ? c && l && f?.async === !1 && f.jitless !== !0 ? (o ||= a(t.shape), i = o(i, f), u ? vc([], p, i, f, d, e, f?.abortEarly === !0) : i) : n(i, f) : (i.issues.push({
			expected: "object",
			code: "invalid_type",
			input: p,
			inst: e
		}), i);
	};
});
function xc(e, t, n, r) {
	for (let n of e) if (n.issues.length === 0) return t.value = n.value, t;
	let i = e.filter((e) => !tr(e));
	return i.length === 1 ? (t.value = i[0].value, i[0]) : (t.issues.push({
		code: "invalid_union",
		input: t.value,
		inst: n,
		errors: e.map((e) => e.issues.map((e) => sr(e, r, ei())))
	}), t);
}
var Sc = /*@__PURE__*/ I("$ZodUnion", (e, t) => {
	yo.init(e, t), F(e, "optin", (e) => e.def.options.some((e) => e._zod.optin === "defaulted") ? "defaulted" : e.def.options.some((e) => e._zod.optin !== void 0) ? "optional" : void 0), F(e, "optout", (e) => e.def.options.some((e) => e._zod.optout === "optional") ? "optional" : void 0), F(e, "values", (e) => {
		if (e.def.options.every((e) => e._zod.values)) return new Set(e.def.options.flatMap((e) => Array.from(e._zod.values)));
	}), F(e, "pattern", (e) => {
		if (e.def.options.every((e) => e._zod.pattern)) {
			let t = e.def.options.map((e) => e._zod.pattern);
			return RegExp(`^(${t.map((e) => on(e.source)).join("|")})$`);
		}
	});
	let n = t.options.length === 1 ? t.options[0]._zod.run : null;
	e._zod.parse = (r, i) => {
		if (n) return n(r, i);
		let a = !1, o = [];
		for (let e of t.options) {
			let t = e._zod.run({
				value: r.value,
				issues: []
			}, i);
			if (t instanceof Promise) o.push(t), a = !0;
			else {
				if (t.issues.length === 0) return t;
				o.push(t);
			}
		}
		return a ? Promise.all(o).then((t) => xc(t, r, e, i)) : xc(o, r, e, i);
	};
}), Cc = /*@__PURE__*/ I("$ZodIntersection", (e, t) => {
	yo.init(e, t), e._zod.parse = (e, n) => {
		let r = e.value, i = t.left._zod.run({
			value: r,
			issues: []
		}, n), a = t.right._zod.run({
			value: r,
			issues: []
		}, n);
		return i instanceof Promise || a instanceof Promise ? Promise.all([i, a]).then(([t, n]) => Tc(e, t, n)) : Tc(e, i, a);
	};
});
function wc(e, t) {
	if (e === t || e instanceof Date && t instanceof Date && +e == +t) return {
		valid: !0,
		data: e
	};
	if (_n(e) && _n(t)) {
		let n = Object.keys(t), r = Object.keys(e).filter((e) => n.indexOf(e) !== -1), i = {
			...e,
			...t
		};
		Object.prototype.hasOwnProperty.call(i, "__proto__") && delete i.__proto__;
		for (let n of r) {
			if (n === "__proto__") continue;
			let r = wc(e[n], t[n]);
			if (!r.valid) return {
				valid: !1,
				mergeErrorPath: [n, ...r.mergeErrorPath]
			};
			i[n] = r.data;
		}
		return {
			valid: !0,
			data: i
		};
	}
	if (Array.isArray(e) && Array.isArray(t)) {
		if (e.length !== t.length) return {
			valid: !1,
			mergeErrorPath: []
		};
		let n = [];
		for (let r = 0; r < e.length; r++) {
			let i = wc(e[r], t[r]);
			if (!i.valid) return {
				valid: !1,
				mergeErrorPath: [r, ...i.mergeErrorPath]
			};
			n.push(i.data);
		}
		return {
			valid: !0,
			data: n
		};
	}
	return {
		valid: !1,
		mergeErrorPath: []
	};
}
function Tc(e, t, n) {
	let r = /* @__PURE__ */ new Map(), i, a = /* @__PURE__ */ new Map(), o = (e, t) => {
		let n;
		if (e.code === "unrecognized_keys" && !e.path?.length) i ??= e, n = e.keys;
		else if (e.code === "invalid_key" && e.origin === "record" && e.path?.length === 1) {
			let t = String(e.path[0]);
			a.has(t) || a.set(t, e), n = [t];
		} else return !1;
		for (let e of n) r.has(e) || r.set(e, {}), r.get(e)[t] = !0;
		return !0;
	};
	for (let n of t.issues) o(n, "l") || e.issues.push(n);
	for (let t of n.issues) o(t, "r") || e.issues.push(t);
	let s = [...r].filter(([, e]) => e.l && e.r).map(([e]) => e);
	if (s.length) {
		let t = i ? s.filter((e) => i.keys.includes(e)) : [];
		t.length && e.issues.push({
			...i,
			keys: t
		});
		for (let n of s) !t.includes(n) && a.has(n) && e.issues.push(a.get(n));
	}
	let c = wc(t.value, n.value);
	if (!c.valid) {
		if (tr(e)) return e;
		throw Error(`Unmergable intersection. Error path: ${JSON.stringify(c.mergeErrorPath)}`);
	}
	return e.value = c.data, e;
}
var Ec = /*@__PURE__*/ I("$ZodRecord", (e, t) => {
	yo.init(e, t);
	let n = Er.memoizer;
	n?.attach(e), e._zod.parse = (r, i) => {
		let a = r.value;
		if (!_n(a)) return r.issues.push({
			expected: "record",
			code: "invalid_type",
			input: a,
			inst: e
		}), r;
		let o = [], s = t.keyType._zod.values;
		if (s && !t.partial) {
			r.value = n ? n.alloc(e, r, {}, i) : {};
			let c = /* @__PURE__ */ new Set(), l;
			for (let n of s) if (typeof n == "string" || typeof n == "number" || typeof n == "symbol") {
				if (c.add(typeof n == "number" ? n.toString() : n), n === "__proto__") continue;
				let s = t.keyType._zod.run({
					value: n,
					issues: []
				}, i);
				if (s instanceof Promise) throw Error("Async schemas not supported in object keys currently");
				if (s.issues.length) {
					r.issues.push({
						code: "invalid_key",
						origin: "record",
						issues: s.issues.map((e) => sr(e, i, ei())),
						input: n,
						path: [n],
						inst: e
					});
					continue;
				}
				let l = s.value;
				if (l === "__proto__") continue;
				let u = t.valueType._zod.run({
					value: a[n],
					issues: []
				}, i);
				u instanceof Promise ? o.push(u.then((e) => {
					e.issues.length && r.issues.push(...rr(n, e.issues)), r.value[l] = e.value;
				})) : (u.issues.length && r.issues.push(...rr(n, u.issues)), r.value[l] = u.value);
			}
			for (let e in a) if (!c.has(e)) {
				if (t.mode === "loose") {
					if (e === "__proto__") continue;
					r.value[e] = a[e];
				} else (l ??= []).push(e);
			}
			l && l.length > 0 && r.issues.push({
				code: "unrecognized_keys",
				input: a,
				inst: e,
				keys: l,
				continue: !0
			});
		} else {
			r.value = n ? n.alloc(e, r, {}, i) : {};
			let c;
			for (let n of Reflect.ownKeys(a)) {
				if (n === "__proto__" || !Object.prototype.propertyIsEnumerable.call(a, n)) continue;
				let l = t.keyType._zod.run({
					value: n,
					issues: []
				}, i);
				if (l instanceof Promise) throw Error("Async schemas not supported in object keys currently");
				if (typeof n == "string" && ya.test(n) && l.issues.length) {
					let e = t.keyType._zod.run({
						value: Number(n),
						issues: []
					}, i);
					if (e instanceof Promise) throw Error("Async schemas not supported in object keys currently");
					e.issues.length === 0 && (l = e);
				}
				if (l.issues.length) {
					t.mode === "loose" ? r.value[n] = a[n] : s ? (c ??= []).push(n) : r.issues.push({
						code: "invalid_key",
						origin: "record",
						issues: l.issues.map((e) => sr(e, i, ei())),
						input: n,
						path: [n],
						inst: e
					});
					continue;
				}
				let u = l.value;
				if (u === "__proto__") continue;
				let d = t.valueType._zod.run({
					value: a[n],
					issues: []
				}, i);
				d instanceof Promise ? o.push(d.then((e) => {
					e.issues.length && r.issues.push(...rr(n, e.issues)), r.value[u] = e.value;
				})) : (d.issues.length && r.issues.push(...rr(n, d.issues)), r.value[u] = d.value);
			}
			c && c.length > 0 && r.issues.push({
				code: "unrecognized_keys",
				input: a,
				inst: e,
				keys: c,
				continue: !0
			});
		}
		return o.length ? Promise.all(o).then(() => r) : r;
	};
}), el = /*@__PURE__*/ I("$ZodEnum", (e, t) => {
	yo.init(e, t);
	let n = en(t.entries), r = new Set(n);
	e._zod.values = r, F(e, "pattern", (e) => {
		let t = en(e.def.entries).filter((e) => yn.has(typeof e));
		return RegExp(t.length ? `^(${t.map((e) => bn(e.toString())).join("|")})$` : "^[^\\s\\S]$");
	}), e._zod.parse = (t, i) => {
		let a = t.value;
		return r.has(a) || t.issues.push({
			code: "invalid_value",
			values: n,
			input: a,
			inst: e
		}), t;
	};
}), R = /*@__PURE__*/ I("$ZodTransform", (e, t) => {
	yo.init(e, t), e._zod.optin = "optional", Er.memoizer?.guard(e), e._zod.parse = (n, r) => {
		if (r.direction === "backward") throw new Tr(e.constructor.name);
		let i = t.transform(n.value, n);
		if (r.async) return (i instanceof Promise ? i : Promise.resolve(i)).then((e) => (n.value = e, n));
		if (i instanceof Promise) throw new wr();
		return n.value = i, n;
	};
});
function tl(e, t) {
	return e.value = t.issues.length ? void 0 : t.value, e;
}
var nl = /*@__PURE__*/ I("$ZodOptional", (e, t) => {
	yo.init(e, t), F(e, "optin", (e) => e.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), e._zod.optout = "optional", F(e, "values", (e) => {
		let t = e.def.innerType._zod.values;
		return t ? /* @__PURE__ */ new Set([...t, void 0]) : void 0;
	}), F(e, "pattern", (e) => {
		let t = e.def.innerType._zod.pattern;
		return t ? RegExp(`^(${on(t.source)})?$`) : void 0;
	}), e._zod.parse = (e, n) => {
		if (e.value === void 0) {
			if (t.innerType._zod.optin !== "defaulted") return e;
			let r = t.innerType._zod.run({
				value: e.value,
				issues: []
			}, n);
			return r instanceof Promise ? r.then((t) => tl(e, t)) : tl(e, r);
		}
		return t.innerType._zod.run(e, n);
	};
}), rl = /*@__PURE__*/ I("$ZodExactOptional", (e, t) => {
	nl.init(e, t), F(e, "values", (e) => e.def.innerType._zod.values), F(e, "pattern", (e) => e.def.innerType._zod.pattern), e._zod.parse = (e, n) => t.innerType._zod.run(e, n);
}), il = /*@__PURE__*/ I("$ZodNullable", (e, t) => {
	yo.init(e, t), F(e, "optin", (e) => e.def.innerType._zod.optin), F(e, "optout", (e) => e.def.innerType._zod.optout), F(e, "pattern", (e) => {
		let t = e.def.innerType._zod.pattern;
		return t ? RegExp(`^(${on(t.source)}|null)$`) : void 0;
	}), F(e, "values", (e) => e.def.innerType._zod.values ? /* @__PURE__ */ new Set([...e.def.innerType._zod.values, null]) : void 0), e._zod.parse = (e, n) => e.value === null ? e : t.innerType._zod.run(e, n);
}), al = /*@__PURE__*/ I("$ZodDefault", (e, t) => {
	yo.init(e, t), e._zod.optin = "defaulted", F(e, "values", (e) => e.def.innerType._zod.values), e._zod.parse = (e, n) => {
		if (n.direction === "backward") return t.innerType._zod.run(e, n);
		if (e.value === void 0) return e.value = t.defaultValue, e;
		let r = t.innerType._zod.run(e, n);
		return r instanceof Promise ? r.then((e) => ol(e, t)) : ol(r, t);
	};
});
function ol(e, t) {
	return e.value === void 0 && (e.value = t.defaultValue), e;
}
var sl = /*@__PURE__*/ I("$ZodPrefault", (e, t) => {
	yo.init(e, t), e._zod.optin = "defaulted", F(e, "values", (e) => e.def.innerType._zod.values), e._zod.parse = (e, n) => (n.direction === "backward" || e.value === void 0 && (e.value = t.defaultValue), t.innerType._zod.run(e, n));
}), cl = /*@__PURE__*/ I("$ZodNonOptional", (e, t) => {
	yo.init(e, t), F(e, "values", (e) => {
		let t = e.def.innerType._zod.values;
		return t ? new Set([...t].filter((e) => e !== void 0)) : void 0;
	}), e._zod.parse = (n, r) => {
		let i = t.innerType._zod.run(n, r);
		return i instanceof Promise ? i.then((t) => ll(t, e)) : ll(i, e);
	};
});
function ll(e, t) {
	return !e.issues.length && e.value === void 0 && e.issues.push({
		code: "invalid_type",
		expected: "nonoptional",
		input: e.value,
		inst: t
	}), e;
}
function ul(e, t, n, r) {
	return t.issues.length ? e.value = n.catchValue({
		...t,
		value: e.value,
		error: { issues: t.issues.map((e) => sr(e, r, ei())) },
		input: e.value
	}) : (e.value = t.value, t.memo && (e.memo = !0)), e;
}
var dl = /*@__PURE__*/ I("$ZodCatch", (e, t) => {
	yo.init(e, t), F(e, "optin", (e) => e.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), F(e, "optout", (e) => e.def.innerType._zod.optout), F(e, "values", (e) => e.def.innerType._zod.values), e._zod.parse = (e, n) => {
		if (n.direction === "backward") return t.innerType._zod.run(e, n);
		let r = t.innerType._zod.run({
			value: e.value,
			issues: []
		}, n);
		return r instanceof Promise ? r.then((r) => ul(e, r, t, n)) : ul(e, r, t, n);
	};
}), fl = /*@__PURE__*/ I("$ZodPipe", (e, t) => {
	yo.init(e, t), F(e, "values", (e) => e.def.in._zod.values), F(e, "optin", (e) => e.def.in._zod.optin), F(e, "optout", (e) => e.def.out._zod.optout), F(e, "propValues", (e) => e.def.in._zod.propValues), e._zod.parse = (e, n) => {
		if (n.direction === "backward") {
			let r = t.out._zod.run(e, n);
			return r instanceof Promise ? r.then((e) => pl(e, t.in, n)) : pl(r, t.in, n);
		}
		let r = t.in._zod.run(e, n);
		return r instanceof Promise ? r.then((e) => pl(e, t.out, n)) : pl(r, t.out, n);
	};
});
function pl(e, t, n) {
	return e.issues.some((e) => e.code !== "unrecognized_keys") ? (e.aborted = !0, e) : t._zod.run({
		value: e.value,
		issues: e.issues
	}, n);
}
var ml = /*@__PURE__*/ I("$ZodReadonly", (e, t) => {
	yo.init(e, t), F(e, "propValues", (e) => e.def.innerType._zod.propValues), F(e, "values", (e) => e.def.innerType._zod.values), F(e, "optin", (e) => e.def.innerType?._zod?.optin), F(e, "optout", (e) => e.def.innerType?._zod?.optout), e._zod.parse = (e, n) => {
		if (n.direction === "backward") return t.innerType._zod.run(e, n);
		let r = t.innerType._zod.run(e, n);
		return r instanceof Promise ? r.then(hl) : hl(r);
	};
});
function hl(e) {
	return e.memo || (e.value = Object.freeze(e.value)), e;
}
var gl = /*@__PURE__*/ I("$ZodCustom", (e, t) => {
	Ta.init(e, t), yo.init(e, t), e._zod.parse = (e, t) => e, e._zod.check = (n) => {
		let r = n.value, i = t.fn(r);
		if (i instanceof Promise) return i.then((t) => _l(t, n, r, e));
		_l(i, n, r, e);
	};
});
function _l(e, t, n, r) {
	if (!e) {
		let e = {
			code: "custom",
			input: n,
			inst: r,
			path: [...r._zod.def.path ?? []],
			continue: !r._zod.def.abort
		};
		r._zod.def.params && (e.params = r._zod.def.params), t.issues.push(fr(e));
	}
}
// node_modules/zod/v4/core/memoizer.js
var vl = class extends Error {
	constructor() {
		super("Cannot parse a reference cycle that closes through a transform"), this.name = "ZodCyclicError";
	}
}, yl = "~memo", bl = [];
function xl(e) {
	return typeof e == "object" && !!e;
}
function Sl(e) {
	return e.map((e) => e.path ? {
		...e,
		path: e.path.slice()
	} : { ...e });
}
var Cl = /*@__PURE__*/ new WeakMap(), wl = 0, Tl = 1, El = 2;
function eu(e, t, n) {
	let r = Cl.get(e);
	if (r !== void 0) return r ? El : wl;
	if (t.has(e)) return El;
	t.add(e);
	let i = wl, a = (e) => {
		if (i !== El && e?._zod) {
			let r = eu(e, t, n);
			r > i && (i = r);
		}
	}, o = (e, r) => {
		let i = wl;
		for (let a of Reflect.ownKeys(e)) {
			let o = Object.getOwnPropertyDescriptor(e, a);
			if (r && !o.enumerable) continue;
			let s = o.get ? Tl : o.value?._zod ? eu(o.value, t, n) : wl;
			s > i && (i = s);
		}
		return i;
	}, s = (e) => {
		e > i && (i = e);
	}, c = e._zod.def;
	switch (c.type) {
		case "object": {
			let e = cn(c);
			s(e ? o(e, !0) : Tl), a(c.catchall);
			break;
		}
		case "array":
			a(c.element);
			break;
		case "tuple":
			for (let e of c.items) a(e);
			a(c.rest);
			break;
		case "record":
		case "map":
			a(c.keyType), a(c.valueType);
			break;
		case "set":
			a(c.valueType);
			break;
		case "union":
			for (let e of c.options) a(e);
			break;
		case "intersection":
			a(c.left), a(c.right);
			break;
		case "optional":
		case "nullable":
		case "default":
		case "prefault":
		case "catch":
		case "readonly":
		case "nonoptional":
		case "promise":
		case "success":
			a(c.innerType);
			break;
		case "pipe":
			a(c.in), a(c.out);
			break;
		case "function":
			a(c.input), a(c.output);
			break;
		case "lazy": {
			let r = c._cachedInner ?? (n ? e._zod.innerType : void 0);
			s(r ? eu(r, t, !1) : Tl);
			break;
		}
		case "template_literal":
		case "string":
		case "number":
		case "int":
		case "boolean":
		case "bigint":
		case "symbol":
		case "undefined":
		case "null":
		case "void":
		case "never":
		case "any":
		case "unknown":
		case "date":
		case "nan":
		case "enum":
		case "literal":
		case "file":
		case "transform":
		case "custom": break;
		default: for (let e in c) {
			let t = Object.getOwnPropertyDescriptor(c, e);
			if (!t || t.get) continue;
			let n = t.value;
			if (n && typeof n == "object") {
				if (n._zod) a(n);
				else if (Array.isArray(n)) for (let e of n) a(e);
			}
		}
	}
	return t.delete(e), function(e, t) {
		return t !== Tl && Cl.set(e, t === El), t;
	}(e, i);
}
var tu, nu = [], ru = {
	alloc(e, t, n) {
		let r = tu;
		if (!r) return n;
		tu = void 0;
		let i = {
			value: n,
			issues: null
		};
		return r.set(t.value, i), nu.push(i), n;
	},
	guard(e) {
		var t;
		(t = e._zod).deferred ?? (t.deferred = []), e._zod.deferred.push(() => {
			let t = e._zod.parse, n = (e, n) => {
				if (n.direction !== "backward" && function(e, t) {
					let n = e[yl]?.backEdges;
					return n !== void 0 && xl(t) && n.has(t);
				}(n, e.value)) throw new vl();
				return t(e, n);
			};
			e._zod.parse = n, e._zod.run === t && (e._zod.run = n);
		});
	},
	attach(e) {
		var t;
		let n, r = !1, i, a;
		(t = e._zod).deferred ?? (t.deferred = []), e._zod.deferred.push(() => {
			let t = e._zod.parse, o = (s, c) => {
				if (n === void 0) {
					let i = eu(e, /* @__PURE__ */ new Set(), !1);
					if (i === wl) return e._zod.parse = t, e._zod.run === o && (e._zod.run = t), t(s, c);
					i === El || r ? n = !0 : r = !0;
				}
				let l = s.value;
				if (!xl(l)) return t(s, c);
				let u = c[yl], d;
				u || (u = {
					buckets: /* @__PURE__ */ new WeakMap(),
					backEdges: void 0
				}, c[yl] = u), i === c ? d = a : (d = function(e, t) {
					let n = e.buckets.get(t);
					return n || (n = /* @__PURE__ */ new WeakMap(), e.buckets.set(t, n)), n;
				}(u, e), i = c, a = d);
				let f = d.get(l);
				if (f) return s.value = f.value, f.issues ? f.issues.length && s.issues.push(...Sl(f.issues)) : (s.memo = !0, u.backEdges ?? (u.backEdges = /* @__PURE__ */ new WeakSet()), u.backEdges.add(f.value)), s;
				tu = d;
				let p = nu.length, m = t(s, c);
				tu = void 0;
				let h = nu.length > p ? nu.pop() : void 0;
				return m instanceof Promise ? m.then((e) => (h && (h.issues = e.issues.length ? Sl(e.issues) : bl), e)) : (h && (h.issues = m.issues.length ? Sl(m.issues) : bl), m);
			};
			e._zod.parse = o, e._zod.run === t && (e._zod.run = o);
		});
	}
}, 
// node_modules/zod/v4/locales/en.js
iu = () => {
	let e = {
		string: {
			unit: "characters",
			verb: "to have"
		},
		file: {
			unit: "bytes",
			verb: "to have"
		},
		array: {
			unit: "items",
			verb: "to have"
		},
		set: {
			unit: "items",
			verb: "to have"
		},
		map: {
			unit: "entries",
			verb: "to have"
		}
	};
	function t(t) {
		return e[t] ?? null;
	}
	let n = {
		regex: "input",
		email: "email address",
		url: "URL",
		emoji: "emoji",
		uuid: "UUID",
		uuidv4: "UUIDv4",
		uuidv6: "UUIDv6",
		nanoid: "nanoid",
		guid: "GUID",
		cuid: "cuid",
		cuid2: "cuid2",
		ulid: "ULID",
		xid: "XID",
		ksuid: "KSUID",
		datetime: "ISO datetime",
		date: "ISO date",
		time: "ISO time",
		duration: "ISO duration",
		ipv4: "IPv4 address",
		ipv6: "IPv6 address",
		mac: "MAC address",
		cidrv4: "IPv4 range",
		cidrv6: "IPv6 range",
		base64: "base64-encoded string",
		base64url: "base64url-encoded string",
		json_string: "JSON string",
		e164: "E.164 number",
		currency_code: "currency code",
		credit_card: "credit card number",
		iban: "IBAN",
		jwt: "JWT",
		template_literal: "input"
	}, r = { nan: "NaN" };
	function i(e, t) {
		return e === "number" && typeof t == "number" && !Number.isFinite(t) ? String(t) : r[e] ?? e;
	}
	return (e) => {
		switch (e.code) {
			case "invalid_type": return `Invalid input: expected ${i(e.expected)}, received ${i(dr(e.input), e.input)}`;
			case "invalid_value": return e.values.length === 1 ? `Invalid input: expected ${Sn(e.values[0])}` : `Invalid option: expected one of ${tn(e.values, "|")}`;
			case "too_big": {
				let n = e.exact ? "exactly " : e.inclusive ? "<=" : "<", r = t(e.origin);
				return r ? `Too big: expected ${e.origin ?? "value"} to have ${n}${e.maximum.toString()} ${r.unit ?? "elements"}` : `Too big: expected ${e.origin ?? "value"} to be ${n}${e.maximum.toString()}`;
			}
			case "too_small": {
				let n = e.exact ? "exactly " : e.inclusive ? ">=" : ">", r = t(e.origin);
				return r ? `Too small: expected ${e.origin} to have ${n}${e.minimum.toString()} ${r.unit}` : `Too small: expected ${e.origin} to be ${n}${e.minimum.toString()}`;
			}
			case "invalid_format": return e.format === "starts_with" ? `Invalid string: must start with "${e.prefix}"` : e.format === "ends_with" ? `Invalid string: must end with "${e.suffix}"` : e.format === "includes" ? `Invalid string: must include "${e.includes}"` : e.format === "regex" ? `Invalid string: must match pattern ${e.pattern}` : `Invalid ${n[e.format] ?? e.format}`;
			case "not_multiple_of": return `Invalid number: must be a multiple of ${e.divisor}`;
			case "unrecognized_keys": return `Unrecognized key${e.keys.length > 1 ? "s" : ""}: ${tn(e.keys, ", ")}`;
			case "invalid_key": return `Invalid key in ${e.origin}`;
			case "invalid_union": return e.options && Array.isArray(e.options) && e.options.length > 0 ? `Invalid discriminator value. Expected ${e.options.map((e) => `'${e}'`).join(" | ")}` : e.inclusive === !1 ? "Invalid input: more than one option matched" : "Invalid input";
			case "invalid_element": return `Invalid value in ${e.origin}`;
			default: return "Invalid input";
		}
	};
}, 
// node_modules/zod/v4/core/registries.js
au, ou = class {
	constructor() {
		this._map = /* @__PURE__ */ new WeakMap(), this._idmap = /* @__PURE__ */ new Map();
	}
	add(e, ...t) {
		let n = t[0];
		return this._map.set(e, n), n && typeof n == "object" && "id" in n && this._idmap.set(n.id, e), this;
	}
	clear() {
		return this._map = /* @__PURE__ */ new WeakMap(), this._idmap = /* @__PURE__ */ new Map(), this;
	}
	remove(e) {
		let t = this._map.get(e);
		return t && typeof t == "object" && "id" in t && this._idmap.delete(t.id), this._map.delete(e), this;
	}
	get(e) {
		let t = e._zod.parent;
		if (t) {
			let n = { ...this.get(t) ?? {} };
			delete n.id;
			let r = {
				...n,
				...this._map.get(e)
			};
			return Object.keys(r).length ? r : void 0;
		}
		return this._map.get(e);
	}
	has(e) {
		return this._map.has(e);
	}
};
(au = globalThis).__zod_globalRegistry ?? (au.__zod_globalRegistry = new ou());
var su = globalThis.__zod_globalRegistry;
// node_modules/zod/v4/core/api.js
function cu(e) {
	return e.checks &&= [...e.checks], e;
}
// @__NO_SIDE_EFFECTS__
function lu(e, t) {
	return new to({
		check: "less_than",
		...P(t),
		value: e,
		inclusive: !1
	});
}
// @__NO_SIDE_EFFECTS__
function uu(e, t) {
	return new to({
		check: "less_than",
		...P(t),
		value: e,
		inclusive: !0
	});
}
// @__NO_SIDE_EFFECTS__
function du(e, t) {
	return new no({
		check: "greater_than",
		...P(t),
		value: e,
		inclusive: !1
	});
}
// @__NO_SIDE_EFFECTS__
function fu(e, t) {
	return new no({
		check: "greater_than",
		...P(t),
		value: e,
		inclusive: !0
	});
}
// @__NO_SIDE_EFFECTS__
function pu(e, t) {
	return new ro({
		check: "multiple_of",
		...P(t),
		value: e
	});
}
// @__NO_SIDE_EFFECTS__
function mu(e, t) {
	return new ao({
		check: "max_length",
		...P(t),
		maximum: e
	});
}
// @__NO_SIDE_EFFECTS__
function hu(e, t) {
	return new oo({
		check: "min_length",
		...P(t),
		minimum: e
	});
}
// @__NO_SIDE_EFFECTS__
function gu(e, t) {
	return new so({
		check: "length_equals",
		...P(t),
		length: e
	});
}
// @__NO_SIDE_EFFECTS__
function _u(e) {
	return new go({
		check: "overwrite",
		tx: e
	});
}
// node_modules/zod/v4/core/to-json-schema.js
function vu(e, ...t) {
	for (let n of t) for (let t of Reflect.ownKeys(n)) Object.prototype.propertyIsEnumerable.call(n, t) && sn(e, t, n[t]);
	return e;
}
function yu(e) {
	let t = e?.target ?? "draft-2020-12";
	return t === "draft-4" && (t = "draft-04"), t === "draft-7" && (t = "draft-07"), {
		processors: e.processors ?? {},
		metadataRegistry: e?.metadata ?? su,
		target: t,
		unrepresentable: e?.unrepresentable ?? "throw",
		override: e?.override ?? (() => {}),
		io: e?.io ?? "output",
		counter: 0,
		seen: /* @__PURE__ */ new Map(),
		sharedDefsExtractedFor: void 0,
		sharedEmitDoneFor: void 0,
		cycles: e?.cycles ?? "ref",
		reused: e?.reused ?? "inline",
		intersections: [],
		deferred: [],
		external: e?.external ?? void 0
	};
}
function bu(e, t, n, r, i) {
	let a = typeof t.unrepresentable == "function" ? t.unrepresentable({
		zodSchema: e,
		path: r.path,
		message: i
	}) : t.unrepresentable;
	if (a === "any") return !1;
	if (a === void 0 || a === "throw") throw Error(i);
	return Object.assign(n, a), !0;
}
function z(e, t, n = {
	path: [],
	schemaPath: []
}) {
	var r;
	let i = e._zod.def, a = t.seen.get(e);
	if (a) return a.count++, n.schemaPath.includes(e) && (a.cycle = n.path), a.schema;
	let o = {
		schema: {},
		count: 1,
		cycle: void 0,
		path: n.path
	};
	t.seen.set(e, o), t.sharedDefsExtractedFor = void 0, t.sharedEmitDoneFor = void 0;
	let s = e._zod.toJSONSchema?.();
	if (s) o.schema = s;
	else {
		let r = {
			...n,
			schemaPath: [...n.schemaPath, e],
			path: n.path
		};
		if (e._zod.processJSONSchema) e._zod.processJSONSchema(t, o.schema, r);
		else {
			let n = o.schema, a = t.processors[i.type];
			if (!a) throw Error(`[toJSONSchema]: Non-representable type encountered: ${i.type}`);
			a(e, t, n, r);
		}
		let a = e._zod.parent;
		a && (o.ref ||= a, z(a, t, r), t.seen.get(a).isParent = !0);
	}
	let c = t.metadataRegistry.get(e);
	return c && vu(o.schema, c), t.io === "input" && rd(e) && (delete o.schema.examples, delete o.schema.default), t.io === "input" && "_prefault" in o.schema && ((r = o.schema).default ?? (r.default = o.schema._prefault)), delete o.schema._prefault, t.seen.get(e).schema;
}
function xu(e) {
	return e.replace(/~/g, "~0").replace(/\//g, "~1");
}
function Su(e, t) {
	let n = e.seen.get(t);
	if (!n) throw Error("Unprocessed schema. This is a bug in Zod.");
	if (e.external && e.sharedDefsExtractedFor === e.external) return;
	let r = /* @__PURE__ */ new Map();
	for (let t of e.seen.entries()) {
		let n = e.metadataRegistry.get(t[0])?.id;
		if (n) {
			let e = r.get(n);
			if (e && e !== t[0]) throw Error(`Duplicate schema id "${n}" detected during JSON Schema conversion. Two different schemas cannot share the same id when converted together.`);
			r.set(n, t[0]);
		}
	}
	let i = (t) => {
		let r = e.target === "draft-2020-12" ? "$defs" : "definitions";
		if (e.external) {
			let n = e.external.registry.get(t[0])?.id, i = e.external.uri ?? ((e) => e);
			if (n) return { ref: i(n) };
			let a = t[1].defId ?? t[1].schema.id ?? `schema${e.counter++}`;
			return t[1].defId = a, {
				defId: a,
				ref: `${i("__shared")}#/${r}/${xu(a)}`
			};
		}
		let i = `#/${r}/`;
		if (t[1] === n && !t[1].schema.id) return { ref: "#" };
		let a = t[1].schema.id ?? `__schema${e.counter++}`;
		return {
			defId: a,
			ref: i + xu(a)
		};
	}, a = (e) => {
		if (e[1].schema.$ref) return;
		let t = e[1], { ref: n, defId: r } = i(e);
		t.def = { ...t.schema }, r && (t.defId = r);
		let a = t.schema;
		for (let e in a) delete a[e];
		a.$ref = n;
	};
	if (e.cycles === "throw") for (let t of e.seen.entries()) {
		let e = t[1];
		if (e.cycle) throw Error(`Cycle detected: #/${e.cycle?.join("/")}/<root>

Set the \`cycles\` parameter to \`"ref"\` to resolve cyclical schemas with defs.`);
	}
	for (let n of e.seen.entries()) {
		let r = n[1];
		if (t === n[0]) a(n);
		else {
			if (e.external) {
				let r = e.external.registry.get(n[0])?.id;
				if (t !== n[0] && r) {
					a(n);
					continue;
				}
			}
			(e.metadataRegistry.get(n[0])?.id || r.cycle || r.count > 1 && e.reused === "ref") && a(n);
		}
	}
	e.external && (e.sharedDefsExtractedFor = e.external);
}
function Cu(e) {
	let t = e.anyOf;
	if (!Array.isArray(t) || t.length === 0 || e.type !== void 0) return;
	let n = [];
	for (let e of t) {
		if (!e || typeof e != "object") return;
		Cu(e);
		let t = Object.keys(e);
		if (t.length !== 1 || t[0] !== "type") return;
		let r = e.type;
		for (let e of Array.isArray(r) ? r : [r]) {
			if (typeof e != "string") return;
			n.includes(e) || n.push(e);
		}
	}
	delete e.anyOf, e.type = n.length === 1 ? n[0] : n;
}
var wu = /* @__PURE__ */ new Set([
	"type",
	"properties",
	"required",
	"additionalProperties"
]), Tu = ["oneOf", "anyOf"];
function Eu(e) {
	let t = e.additionalProperties;
	return t === void 0 || t === !1 || typeof t != "object" || !t ? null : Object.keys(t).length ? t : null;
}
function ed(e) {
	let t = [];
	for (let n of e) {
		if (typeof n != "object" || n.type !== "object") return null;
		for (let e in n) if (!wu.has(e)) return null;
		t.push(n);
	}
	let n = {}, r = /* @__PURE__ */ new Set();
	for (let e of t) {
		for (let r in e.properties) {
			if (Object.prototype.hasOwnProperty.call(n, r)) continue;
			let e = [];
			for (let n of t) {
				let t = n.properties?.[r] ?? Eu(n);
				t != null && (e.some((e) => JSON.stringify(e) === JSON.stringify(t)) || e.push(t));
			}
			sn(n, r, e.length === 1 ? e[0] : ed(e) ?? { allOf: e });
		}
		for (let t of e.required ?? []) r.add(t);
	}
	let i = {
		type: "object",
		properties: n
	};
	if (r.size && (i.required = [...r]), t.every((e) => e.additionalProperties === !1)) i.additionalProperties = !1;
	else {
		let e = [];
		for (let n of t) {
			let t = Eu(n);
			t && !e.some((e) => JSON.stringify(e) === JSON.stringify(t)) && e.push(t);
		}
		e.length === 1 ? i.additionalProperties = e[0] : e.length > 1 && (i.additionalProperties = { allOf: e });
	}
	return i;
}
function td(e) {
	let t = e.allOf;
	if (!Array.isArray(t) || t.length < 2) return;
	for (let t of wu) if (t in e) return;
	let n = t.filter((e) => Tu.some((t) => Array.isArray(e[t]))), r = null;
	if (!n.length) r = ed(t);
	else {
		let e = n[0], i = Tu.find((t) => Array.isArray(e[t]));
		if (Object.keys(e).length !== 1) return;
		let a = t.filter((t) => t !== e), o = e[i].map((e) => ed([...a, e]));
		if (o.some((e) => !e)) return;
		r = { [i]: o };
	}
	r && (delete e.allOf, vu(e, r));
}
function nd(e, t) {
	let n = e.seen.get(t);
	if (!n) throw Error("Unprocessed schema. This is a bug in Zod.");
	let r = (t) => {
		let n = e.seen.get(t);
		if (n.ref === null) return;
		let i = n.def ?? n.schema, a = { ...i }, o = n.ref;
		if (n.ref = null, o) {
			r(o);
			let n = e.seen.get(o), s = n.schema;
			if (s.$ref && (e.target === "draft-07" || e.target === "draft-04" || e.target === "openapi-3.0") ? (i.allOf = i.allOf ?? [], i.allOf.push(s)) : vu(i, s), vu(i, a), t._zod.parent === o) for (let e in i) e !== "$ref" && e !== "allOf" && (e in a || delete i[e]);
			if (s.$ref && n.def) for (let e in i) e !== "$ref" && e !== "allOf" && e in n.def && JSON.stringify(i[e]) === JSON.stringify(n.def[e]) && delete i[e];
		}
		let s = t._zod.parent;
		if (s && s !== o) {
			r(s);
			let t = e.seen.get(s);
			if (t?.schema.$ref && (i.$ref = t.schema.$ref, t.def)) for (let e in i) e !== "$ref" && e !== "allOf" && e in t.def && JSON.stringify(i[e]) === JSON.stringify(t.def[e]) && delete i[e];
		}
		e.override({
			zodSchema: t,
			jsonSchema: i,
			path: n.path ?? []
		});
	};
	if (!e.external || e.sharedEmitDoneFor !== e.external) {
		for (let t of [...e.seen.entries()].reverse()) r(t[0]);
		if (e.target !== "openapi-3.0") for (let t of e.seen.entries()) Cu(t[1].def ?? t[1].schema);
		for (let t of e.deferred) t();
		if (e.intersections.length) {
			let t = /* @__PURE__ */ new Map();
			for (let n of e.seen.values()) for (let e of [n.schema, n.def]) {
				let n = e?.allOf;
				if (!Array.isArray(n)) continue;
				let r = t.get(n);
				r ? r.push(e) : t.set(n, [e]);
			}
			for (let n of e.intersections) for (let e of t.get(n) ?? []) td(e);
		}
	}
	let i = {};
	if (e.target === "draft-2020-12" ? i.$schema = "https://json-schema.org/draft/2020-12/schema" : e.target === "draft-07" ? i.$schema = "http://json-schema.org/draft-07/schema#" : e.target === "draft-04" ? i.$schema = "http://json-schema.org/draft-04/schema#" : e.target, e.external?.uri) {
		let n = e.external.registry.get(t)?.id;
		if (!n) throw Error("Schema is missing an `id` property");
		i.$id = e.external.uri(n);
	}
	vu(i, n.defId ? n.schema : n.def ?? n.schema);
	let a = e.metadataRegistry.get(t)?.id;
	a !== void 0 && i.id === a && delete i.id;
	let o = e.external?.defs ?? {};
	if (!e.external || e.sharedEmitDoneFor !== e.external) for (let t of e.seen.entries()) {
		let e = t[1];
		e.def && e.defId && (e.def.id === e.defId && delete e.def.id, sn(o, e.defId, e.def));
	}
	e.external && (e.sharedEmitDoneFor = e.external), e.external || Object.keys(o).length > 0 && (e.target === "draft-2020-12" ? i.$defs = o : i.definitions = o);
	try {
		let n = JSON.parse(JSON.stringify(i));
		return Object.defineProperty(n, "~standard", {
			value: {
				...t["~standard"],
				jsonSchema: {
					input: ad(t, "input", e.processors),
					output: ad(t, "output", e.processors)
				}
			},
			enumerable: !1,
			writable: !1
		}), n;
	} catch {
		throw Error("Error converting schema to JSON.");
	}
}
function rd(e, t) {
	let n = t ?? { seen: /* @__PURE__ */ new Set() };
	if (n.seen.has(e)) return !1;
	n.seen.add(e);
	let r = e._zod.def;
	if (r.type === "transform") return !0;
	if (r.type === "array") return rd(r.element, n);
	if (r.type === "set") return rd(r.valueType, n);
	if (r.type === "lazy") return rd(r.getter(), n);
	if (r.type === "promise" || r.type === "optional" || r.type === "nonoptional" || r.type === "nullable" || r.type === "readonly" || r.type === "default" || r.type === "prefault" || r.type === "catch") return rd(r.innerType, n);
	if (r.type === "intersection") return rd(r.left, n) || rd(r.right, n);
	if (r.type === "record" || r.type === "map") return rd(r.keyType, n) || rd(r.valueType, n);
	if (r.type === "pipe") return e._zod.traits.has("$ZodCodec") ? !0 : rd(r.in, n) || rd(r.out, n);
	if (r.type === "object") {
		for (let e in r.shape) if (rd(r.shape[e], n)) return !0;
		return !1;
	}
	if (r.type === "union") {
		for (let e of r.options) if (rd(e, n)) return !0;
		return !1;
	}
	if (r.type === "tuple") {
		for (let e of r.items) if (rd(e, n)) return !0;
		return !!(r.rest && rd(r.rest, n));
	}
	return !1;
}
var id = (e, t = {}) => (n) => {
	let r = yu({
		...n,
		processors: t
	});
	return z(e, r), Su(r, e), nd(r, e);
}, ad = (e, t, n = {}) => (r) => {
	let { libraryOptions: i, target: a } = r ?? {}, o = yu({
		...i ?? {},
		target: a,
		io: t,
		processors: n
	});
	return z(e, o), Su(o, e), nd(o, e);
}, 
// node_modules/zod/v4/core/json-schema-processors.js
od = (e, t, n) => {
	(e[t] === void 0 || n > e[t]) && (e[t] = n);
}, sd = (e, t, n) => {
	(e[t] === void 0 || n < e[t]) && (e[t] = n);
}, cd = (e, t) => {
	od(e, "minimum", t), sd(e, "maximum", t);
}, ld = (e, t) => {
	e.multipleOf ??= [], e.multipleOf.includes(t) || e.multipleOf.push(t);
}, ud = (e, t) => {
	e.patterns ??= /* @__PURE__ */ new Set(), e.patterns.add(t);
}, dd = (e, t) => {
	e.mime = e.mime ? e.mime.filter((e) => t.includes(e)) : [...t];
}, fd = (e, t) => {
	e.format = t, t.includes("int") && (e.isInt = !0);
}, pd = (e, t) => od(e, "minimum", t.minimum), md = (e, t) => sd(e, "maximum", t.maximum), hd = (e) => (t, n) => {
	fd(t, n.format);
	let [r, i] = e[n.format];
	od(t, "minimum", r), sd(t, "maximum", i);
}, gd = {
	greater_than: (e, t) => od(e, t.inclusive ? "minimum" : "exclusiveMinimum", t.value),
	less_than: (e, t) => sd(e, t.inclusive ? "maximum" : "exclusiveMaximum", t.value),
	multiple_of: (e, t) => ld(e, t.value),
	number_format: hd(Cn),
	bigint_format: hd(n),
	min_length: pd,
	max_length: md,
	length_equals: (e, t) => cd(e, t.length),
	min_size: pd,
	max_size: md,
	size_equals: (e, t) => cd(e, t.size),
	string_format: (e, t) => {
		fd(e, t.format), t.pattern && ud(e, t.pattern), (t.format === "base64" || t.format === "base64url") && (e.contentEncoding = t.format), (t.local || t.precision === -1) && (e.laxFormat = !0);
	},
	mime_type: (e, t) => dd(e, t.mime)
};
function _d(e) {
	let t = {}, n = e._zod.def, r = e._zod.traits.has("$ZodCheck") ? [e, ...n.checks ?? []] : n.checks ?? [];
	for (let e of r) gd[e._zod.def.check]?.(t, e._zod.def);
	let i = e._zod.bag;
	i.minimum !== void 0 && od(t, "minimum", i.minimum), i.exclusiveMinimum !== void 0 && od(t, "exclusiveMinimum", i.exclusiveMinimum), i.maximum !== void 0 && sd(t, "maximum", i.maximum), i.exclusiveMaximum !== void 0 && sd(t, "exclusiveMaximum", i.exclusiveMaximum), i.multipleOf !== void 0 && ld(t, i.multipleOf), i.format !== void 0 && (t.format ??= i.format, i.format.includes("int") && (t.isInt = !0)), i.mime && dd(t, i.mime);
	for (let e of i.patterns ?? []) ud(t, e);
	return t;
}
var vd = {
	guid: "uuid",
	url: "uri",
	datetime: "date-time",
	json_string: "json-string",
	regex: ""
}, yd = /* @__PURE__ */ new Map([[Ts, ua], [ec, da]]), bd = (e) => yd.get(e) ?? e, xd = (e, t, n, r) => {
	n.type = "string";
	let { minimum: i, maximum: a, format: o, patterns: s, contentEncoding: c, laxFormat: l } = _d(e);
	if (typeof i == "number" && (n.minLength = i), typeof a == "number" && (n.maxLength = a), o && (n.format = vd[o] ?? o, n.format === "" && delete n.format, o === "time" || l) && delete n.format, c && (n.contentEncoding = c), s && s.size > 0) {
		let e = [...s].map(bd);
		e.length === 1 ? n.pattern = e[0].source : e.length > 1 && (n.allOf = [...e.map((e) => ({
			...t.target === "draft-07" || t.target === "draft-04" || t.target === "openapi-3.0" ? { type: "string" } : {},
			pattern: e.source
		}))]);
	}
}, Sd = (e, t, n, r) => {
	let { minimum: i, maximum: a, multipleOf: o, exclusiveMaximum: s, exclusiveMinimum: c, isInt: l } = _d(e);
	n.type = l ? "integer" : "number";
	let u = typeof c == "number" && c >= (i ?? -1e400), d = typeof s == "number" && s <= (a ?? 1e400), f = t.target === "draft-04" || t.target === "openapi-3.0";
	if (u ? f ? (n.minimum = c, n.exclusiveMinimum = !0) : n.exclusiveMinimum = c : typeof i == "number" && (n.minimum = i), d ? f ? (n.maximum = s, n.exclusiveMaximum = !0) : n.exclusiveMaximum = s : typeof a == "number" && (n.maximum = a), o) {
		let i = /* @__PURE__ */ new Set();
		for (let a of o) Number.isFinite(a) && a !== 0 ? i.add(Math.abs(a)) : bu(e, t, n, r, `A multipleOf divisor of ${a} cannot be represented in JSON Schema`);
		let [a, ...s] = i;
		a !== void 0 && (n.multipleOf = a), s.length && (n.allOf = [...n.allOf ?? [], ...s.map((e) => ({ multipleOf: e }))]);
	}
}, Cd = (e, t, n, r) => {
	n.type = "boolean";
}, wd = (e, t, n, r) => {
	t.target === "openapi-3.0" ? (n.type = "string", n.nullable = !0, n.enum = [null]) : n.type = "null";
}, Td = (e, t, n, r) => {
	bu(e, t, n, r, "Undefined cannot be represented in JSON Schema");
}, Ed = (e, t, n, r) => {
	n.not = {};
}, ef = (e, t, n, r) => {
	let i = en(e._zod.def.entries);
	i.length === 0 ? n.not = {} : (i.every((e) => typeof e == "number") && (n.type = "number"), i.every((e) => typeof e == "string") && (n.type = "string"), n.enum = i);
}, tf = (e, t, n, r) => {
	bu(e, t, n, r, "Custom types cannot be represented in JSON Schema");
}, nf = (e, t, n, r) => {
	bu(e, t, n, r, "Transforms cannot be represented in JSON Schema");
}, rf = (e, t, n, r) => {
	let i = n, a = e._zod.def, { minimum: o, maximum: s } = _d(e);
	typeof o == "number" && (i.minItems = o), typeof s == "number" && (i.maxItems = s), i.type = "array", i.items = z(a.element, t, {
		...r,
		path: [...r.path, "items"]
	});
};
function B(e) {
	let t = e._zod.def;
	return t.type === "pipe" && t.in._zod.traits.has("$ZodTransform") ? B(t.out) : t.type === "catch" ? B(t.innerType) : e._zod.optin;
}
var V = (e, t, n, r) => {
	let i = e._zod.def, a = i.shape;
	if (Object.getOwnPropertySymbols(a).length && bu(e, t, n, r, "Symbol keys cannot be represented in JSON Schema")) return;
	n.type = "object", n.properties = {};
	for (let e in a) sn(n.properties, e, z(a[e], t, {
		...r,
		path: [
			...r.path,
			"properties",
			e
		]
	}));
	let o = [];
	for (let e of Object.keys(a)) {
		let n = i.shape[e];
		(t.io === "input" ? B(n) === void 0 : n._zod.optout === void 0) && o.push(e);
	}
	o.length > 0 && (n.required = o), i.catchall?._zod.def.type === "never" ? n.additionalProperties = !1 : i.catchall ? i.catchall && (n.additionalProperties = z(i.catchall, t, {
		...r,
		path: [...r.path, "additionalProperties"]
	})) : t.io === "output" && (n.additionalProperties = !1);
}, af = (e, t, n, r) => {
	let i = e._zod.def, a = i.inclusive === !1, o = i.options.map((e, n) => z(e, t, {
		...r,
		path: [
			...r.path,
			a ? "oneOf" : "anyOf",
			n
		]
	}));
	a ? n.oneOf = o : n.anyOf = o;
}, of = (e, t, n, r) => {
	let i = e._zod.def, a = z(i.left, t, {
		...r,
		path: [
			...r.path,
			"allOf",
			0
		]
	}), o = z(i.right, t, {
		...r,
		path: [
			...r.path,
			"allOf",
			1
		]
	}), s = (e) => "allOf" in e && Object.keys(e).length === 1, c = [...s(a) ? a.allOf : [a], ...s(o) ? o.allOf : [o]];
	n.allOf = c, t.intersections.push(c);
};
function sf(e, t, n) {
	if (t.$ref) {
		if (n.has(t)) return t;
		n.add(t);
		let r = e.get(t)?.def;
		if (!r) return t;
		let i = sf(e, r, n);
		return i === r ? t : i;
	}
	for (let r of ["anyOf", "oneOf"]) {
		let i = t[r];
		if (!Array.isArray(i)) continue;
		let a = i.map((t) => sf(e, t, n));
		a.some((e, t) => e !== i[t]) && (t = {
			...t,
			[r]: a
		});
	}
	let r = Array.isArray(t.type) ? t.type : [t.type], i = !r.includes("string") && r.some((e) => e === "number" || e === "integer"), a = t.enum ?? (t.const === void 0 ? void 0 : [t.const]);
	if (!i && !a?.some((e) => typeof e == "number")) return t;
	let { minimum: o, maximum: s, exclusiveMinimum: c, exclusiveMaximum: l, multipleOf: u, format: d, id: f, ...p } = t;
	return p.enum ? p.enum = p.enum.map((e) => typeof e == "number" ? String(e) : e) : typeof p.const == "number" && (p.const = String(p.const)), i && (p.type = "string", a || (p.pattern = (r.includes("number") ? ya : va).source)), p;
}
var cf = /* @__PURE__ */ new WeakMap(), lf = (e, t, n, r) => {
	let i = e._zod.def;
	n.type = "object";
	let a = i.keyType, o = _d(a).patterns;
	if (i.mode === "loose" && o && o.size > 0) {
		let e = z(i.valueType, t, {
			...r,
			path: [
				...r.path,
				"patternProperties",
				"*"
			]
		});
		n.patternProperties = {};
		for (let t of o) sn(n.patternProperties, bd(t).source, e);
	} else {
		if (t.target === "draft-07" || t.target === "draft-2020-12") {
			n.propertyNames = z(i.keyType, t, {
				...r,
				path: [...r.path, "propertyNames"]
			});
			let a = cf.get(t);
			a || (a = [], cf.set(t, a), t.deferred.push(() => function(e) {
				let t = /* @__PURE__ */ new Map();
				for (let n of e.seen.values()) n.def && !t.has(n.schema) && t.set(n.schema, n);
				let n = /* @__PURE__ */ new Map();
				for (let r of cf.get(e) ?? []) {
					let i = e.seen.get(r), a = (i?.def ?? i?.schema)?.propertyNames;
					if (!a || a === !0 || n.has(a)) continue;
					let o = sf(t, a, /* @__PURE__ */ new Set());
					o !== a && n.set(a, o);
				}
				if (n.size) for (let t of e.seen.values()) for (let e of [t.schema, t.def]) {
					let t = e && n.get(e.propertyNames);
					t && (e.propertyNames = t);
				}
			}(t))), a.push(e);
		}
		n.additionalProperties = z(i.valueType, t, {
			...r,
			path: [...r.path, "additionalProperties"]
		});
	}
	let s = a._zod.values, c = t.io === "input" && B(i.valueType) !== void 0;
	if (s && !i.partial && !c) {
		let e = [...s].filter((e) => typeof e == "string" || typeof e == "number");
		e.length > 0 && (n.required = e.map(String));
	}
}, uf = (e, t, n, r) => {
	let i = e._zod.def, a = z(i.innerType, t, r), o = t.seen.get(e);
	t.target === "openapi-3.0" ? (o.ref = i.innerType, n.nullable = !0) : n.anyOf = [a, { type: "null" }];
}, df = (e, t, n, r) => {
	let i = e._zod.def;
	z(i.innerType, t, r);
	let a = t.seen.get(e);
	a.ref = i.innerType;
}, ff = Symbol();
function pf(e, t, n, r, i) {
	let a = !1, o = JSON.stringify(e, (e, t) => typeof t == "bigint" ? (a = !0, null) : t);
	return a ? (bu(t, n, r, i, "BigInt defaults cannot be represented in JSON Schema"), ff) : JSON.parse(o);
}
var mf = (e, t, n, r) => {
	let i = e._zod.def;
	z(i.innerType, t, r);
	let a = t.seen.get(e);
	a.ref = i.innerType;
	let o = pf(i.defaultValue, e, t, n, r);
	o !== ff && (n.default = o);
}, hf = (e, t, n, r) => {
	let i = e._zod.def;
	z(i.innerType, t, r);
	let a = t.seen.get(e);
	if (a.ref = i.innerType, t.io !== "input") return;
	let o = pf(i.defaultValue, e, t, n, r);
	o !== ff && (n._prefault = o);
}, gf = (e, t, n, r) => {
	let i = e._zod.def;
	z(i.innerType, t, r);
	let a = t.seen.get(e), o;
	a.ref = i.innerType;
	try {
		o = i.catchValue(void 0);
	} catch {
		bu(e, t, n, r, "Dynamic catch values are not supported in JSON Schema");
		return;
	}
	n.default = o;
}, _f = (e, t, n, r) => {
	let i = e._zod.def, a = i.in._zod.traits.has("$ZodTransform"), o = t.io === "input" ? a ? i.out : i.in : i.out;
	z(o, t, r);
	let s = t.seen.get(e);
	s.ref = o;
}, vf = (e, t, n, r) => {
	let i = e._zod.def;
	z(i.innerType, t, r);
	let a = t.seen.get(e);
	a.ref = i.innerType, n.readOnly = !0;
}, yf = (e, t, n, r) => {
	let i = e._zod.def;
	z(i.innerType, t, r);
	let a = t.seen.get(e);
	a.ref = i.innerType;
}, 
// node_modules/zod/v4/classic/errors.js
bf = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
function xf(e, t, n) {
	Object.defineProperty(e, t, {
		configurable: !0,
		enumerable: !1,
		get() {
			let e = n(this);
			return Object.defineProperty(this, t, {
				value: e,
				configurable: !0,
				writable: !0
			}), e;
		},
		set(e) {
			Object.defineProperty(this, t, {
				value: e,
				configurable: !0,
				writable: !0
			});
		}
	});
}
var H = /*@__PURE__*/ I("ZodError", (e, t) => {
	ii.init(e, t), e.name = "ZodError";
	let n = Object.getPrototypeOf(e);
	bf.has(n) || (bf.add(n), xf(n, "format", (e) => (t) => si(e, t)), xf(n, "flatten", (e) => (t) => oi(e, t)), xf(n, "addIssue", (e) => (t) => {
		e.issues.push(t), e.message = JSON.stringify(e.issues, nn, 2);
	}), xf(n, "addIssues", (e) => (t) => {
		e.issues.push(...t), e.message = JSON.stringify(e.issues, nn, 2);
	}), Object.defineProperty(n, "isEmpty", {
		configurable: !0,
		enumerable: !1,
		get() {
			return this.issues.length === 0;
		}
	}));
}, void 0, { Parent: Error }), 
// node_modules/zod/v4/classic/parse.js
Sf = /* @__PURE__ */ li(H), Cf = /* @__PURE__ */ ui(H), wf = /* @__PURE__ */ di(H), Tf = /* @__PURE__ */ pi(H), Ef = /* @__PURE__ */ vi(H), ep = /* @__PURE__ */ yi(H), tp = /* @__PURE__ */ bi(H), np = /* @__PURE__ */ xi(H), rp = /* @__PURE__ */ ((e) => (t, n, r) => {
	let i = r ? {
		...r,
		direction: "backward"
	} : { direction: "backward" };
	return di(e)(t, n, i);
})(H), ip = /* @__PURE__ */ ((e) => (t, n, r) => di(e)(t, n, r))(H), ap = /* @__PURE__ */ ((e) => async (t, n, r) => {
	let i = r ? {
		...r,
		direction: "backward"
	} : { direction: "backward" };
	return pi(e)(t, n, i);
})(H), op = /* @__PURE__ */ ((e) => async (t, n, r) => pi(e)(t, n, r))(H);
function sp() {
	Er.memoizer || ei({ memoizer: ru });
}
var cp = /*@__PURE__*/ I("ZodType", (e, t) => (Er.localeError || ei({ localeError: iu() }), yo.init(e, t), e.def = t, e.type = t.type, e), {
	check(...e) {
		let t = this.def;
		return this.clone(fn(t, { checks: [...t.checks ?? [], ...e.map((e) => typeof e == "function" ? { _zod: {
			check: e,
			def: { check: "custom" },
			onattach: []
		} } : e)] }), { parent: !0 });
	},
	with(...e) {
		return this.check(...e);
	},
	clone(e, t) {
		return xn(this, e, t);
	},
	brand() {
		return this;
	},
	register(e, t) {
		return e.add(this, t), this;
	},
	refine(e, t) {
		return this.check(hh(e, t));
	},
	superRefine(e, t) {
		return this.check(/* @__PURE__ */ function(e, t) {
			let n = /* @__PURE__ */ function(e, t) {
				let n = new Ta({
					check: "custom",
					...P(t)
				});
				return n._zod.check = e, n;
			}((t) => (t.addIssue = (e) => {
				typeof e == "string" ? t.issues.push(fr(e, t.value, n._zod.def)) : (e.fatal && (e.continue = !1), e.code ??= "custom", "input" in e || (e.input = t.value), e.inst ??= n, e.continue ??= !n._zod.def.abort, t.issues.push(fr(e)));
			}, e(t.value, t)), t);
			return n;
		}(e, t));
	},
	overwrite(e) {
		return this.check(/* @__PURE__ */ _u(e));
	},
	optional() {
		return rh(this);
	},
	exactOptional() {
		return function(e) {
			return new ih({
				type: "optional",
				innerType: e
			});
		}(this);
	},
	nullable() {
		return oh(this);
	},
	nullish() {
		return rh(oh(this));
	},
	nonoptional(e) {
		return function(e, t) {
			return new lh({
				type: "nonoptional",
				innerType: e,
				...P(t)
			});
		}(this, e);
	},
	array() {
		return bm(this);
	},
	or(e) {
		return wm([this, e]);
	},
	and(e) {
		return function(e, t) {
			return new Tm({
				type: "intersection",
				left: e,
				right: t
			});
		}(this, e);
	},
	transform(e) {
		return fh(this, function(e) {
			return new th({
				type: "transform",
				transform: e
			});
		}(e));
	},
	default(e) {
		return function(e, t) {
			return new sh({
				type: "default",
				innerType: e,
				get defaultValue() {
					return typeof t == "function" ? t() : vn(t);
				}
			});
		}(this, e);
	},
	prefault(e) {
		return function(e, t) {
			return new ch({
				type: "prefault",
				innerType: e,
				get defaultValue() {
					return typeof t == "function" ? t() : vn(t);
				}
			});
		}(this, e);
	},
	catch(e) {
		return function(e, t) {
			return new uh({
				type: "catch",
				innerType: e,
				catchValue: typeof t == "function" ? t : function(e) {
					let t = () => e;
					return t[br] = !0, t;
				}(t)
			});
		}(this, e);
	},
	pipe(e) {
		return fh(this, e);
	},
	readonly() {
		return function(e) {
			return new ph({
				type: "readonly",
				innerType: e
			});
		}(this);
	},
	describe(e) {
		let t = this.clone();
		return su.add(t, { description: e }), t;
	},
	meta(...e) {
		if (e.length === 0) return su.get(this);
		let t = this.clone();
		return su.add(t, e[0]), t;
	},
	isOptional() {
		return this.safeParse(void 0).success;
	},
	isNullable() {
		return this.safeParse(null).success;
	},
	apply(e, ...t) {
		return t.length === 0 ? e(this) : e(this, ...t);
	},
	get "~standard"() {
		return mr(this, "~standard", {
			...So(this),
			jsonSchema: {
				input: ad(this, "input"),
				output: ad(this, "output")
			}
		});
	},
	set "~standard"(e) {
		pr(this, "~standard", e);
	},
	parse: function e(t, n) {
		return Sf(this, t, n, { callee: e });
	},
	parseAsync: async function e(t, n) {
		return await Cf(this, t, n, { callee: e });
	},
	safeParse(e, t) {
		return wf(this, e, t);
	},
	async safeParseAsync(e, t) {
		return Tf(this, e, t);
	},
	get spa() {
		return this?.safeParseAsync;
	},
	set spa(e) {
		pr(this, "spa", e);
	},
	validate(e, t) {
		return gi(this, e, t);
	},
	validateAsync(e, t) {
		return _i(this, e, t);
	},
	encode: function e(t, n) {
		return Ef(this, t, n, { callee: e });
	},
	decode: function e(t, n) {
		return ep(this, t, n, { callee: e });
	},
	encodeAsync: async function e(t, n) {
		return await tp(this, t, n, { callee: e });
	},
	decodeAsync: async function e(t, n) {
		return await np(this, t, n, { callee: e });
	},
	safeEncode(e, t) {
		return rp(this, e, t);
	},
	safeDecode(e, t) {
		return ip(this, e, t);
	},
	async safeEncodeAsync(e, t) {
		return ap(this, e, t);
	},
	async safeDecodeAsync(e, t) {
		return op(this, e, t);
	},
	toJSONSchema(e) {
		return id(this, {})(e);
	},
	get description() {
		return su.get(this)?.description;
	},
	get _def() {
		return this._zod.def;
	}
}), lp = /*@__PURE__*/ I("_ZodString", (e, t) => {
	Co.init(e, t), cp.init(e, t), e._zod.processJSONSchema = (t, n, r) => xd(e, t, n, r);
}, /*@__PURE__*/ r({
	format: (e) => _d(e).format ?? null,
	minLength: (e) => _d(e).minimum ?? null,
	maxLength: (e) => _d(e).maximum ?? null
}, {
	regex(...e) {
		return this.check(/* @__PURE__ */ function(e, t) {
			return new lo({
				check: "string_format",
				format: "regex",
				...P(t),
				pattern: e
			});
		}(...e));
	},
	includes(...e) {
		return this.check(/* @__PURE__ */ function(e, t) {
			return new po({
				check: "string_format",
				format: "includes",
				...P(t),
				includes: e
			});
		}(...e));
	},
	startsWith(...e) {
		return this.check(/* @__PURE__ */ function(e, t) {
			return new mo({
				check: "string_format",
				format: "starts_with",
				...P(t),
				prefix: e
			});
		}(...e));
	},
	endsWith(...e) {
		return this.check(/* @__PURE__ */ function(e, t) {
			return new ho({
				check: "string_format",
				format: "ends_with",
				...P(t),
				suffix: e
			});
		}(...e));
	},
	min(...e) {
		return this.check(/* @__PURE__ */ hu(...e));
	},
	max(...e) {
		return this.check(/* @__PURE__ */ mu(...e));
	},
	length(...e) {
		return this.check(/* @__PURE__ */ gu(...e));
	},
	nonempty(...e) {
		return this.check(/* @__PURE__ */ hu(1, ...e));
	},
	lowercase(e) {
		return this.check(/* @__PURE__ */ function(e) {
			return new uo({
				check: "string_format",
				format: "lowercase",
				...P(e)
			});
		}(e));
	},
	uppercase(e) {
		return this.check(/* @__PURE__ */ function(e) {
			return new fo({
				check: "string_format",
				format: "uppercase",
				...P(e)
			});
		}(e));
	},
	trim() {
		return this.check(/* @__PURE__ */ _u((e) => e.trim()));
	},
	normalize(...e) {
		return this.check(/* @__PURE__ */ function(e) {
			return /* @__PURE__ */ _u((t) => t.normalize(e));
		}(...e));
	},
	toLowerCase() {
		return this.check(/* @__PURE__ */ _u((e) => e.toLowerCase()));
	},
	toUpperCase() {
		return this.check(/* @__PURE__ */ _u((e) => e.toUpperCase()));
	},
	slugify() {
		return this.check(/* @__PURE__ */ _u((e) => e.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "")));
	}
})), up = /*@__PURE__*/ I("ZodString", (e, t) => {
	Co.init(e, t), lp.init(e, t);
}, {
	email(e) {
		return this.check(/* @__PURE__ */ function(e, t) {
			return new e({
				type: "string",
				format: "email",
				check: "string_format",
				abort: !1,
				...P(t)
			});
		}(gp, e));
	},
	url(e) {
		return this.check(/* @__PURE__ */ function(e, t) {
			return new e({
				type: "string",
				format: "url",
				check: "string_format",
				abort: !1,
				...P(t)
			});
		}(yp, e));
	},
	jwt(e) {
		return this.check(/* @__PURE__ */ function(e, t) {
			return new e({
				type: "string",
				format: "jwt",
				check: "string_format",
				abort: !1,
				...P(t)
			});
		}(sm, e));
	},
	emoji(e) {
		return this.check(/* @__PURE__ */ function(e, t) {
			return new e({
				type: "string",
				format: "emoji",
				check: "string_format",
				abort: !1,
				...P(t)
			});
		}(bp, e));
	},
	guid(e) {
		return this.check(/* @__PURE__ */ function(e, t) {
			return new e({
				type: "string",
				format: "guid",
				check: "string_format",
				abort: !1,
				...P(t)
			});
		}(_p, e));
	},
	uuid(e) {
		return this.check(/* @__PURE__ */ function(e, t) {
			return new e({
				type: "string",
				format: "uuid",
				check: "string_format",
				abort: !1,
				...P(t)
			});
		}(vp, e));
	},
	uuidv4(e) {
		return this.check(/* @__PURE__ */ function(e, t) {
			return new e({
				type: "string",
				format: "uuid",
				check: "string_format",
				abort: !1,
				version: "v4",
				...P(t)
			});
		}(vp, e));
	},
	uuidv6(e) {
		return this.check(/* @__PURE__ */ function(e, t) {
			return new e({
				type: "string",
				format: "uuid",
				check: "string_format",
				abort: !1,
				version: "v6",
				...P(t)
			});
		}(vp, e));
	},
	uuidv7(e) {
		return this.check(/* @__PURE__ */ function(e, t) {
			return new e({
				type: "string",
				format: "uuid",
				check: "string_format",
				abort: !1,
				version: "v7",
				...P(t)
			});
		}(vp, e));
	},
	nanoid(e) {
		return this.check(/* @__PURE__ */ function(e, t) {
			return new e({
				type: "string",
				format: "nanoid",
				check: "string_format",
				abort: !1,
				...P(t)
			});
		}(xp, e));
	},
	cuid(e) {
		return this.check(/* @__PURE__ */ function(e, t) {
			return new e({
				type: "string",
				format: "cuid",
				check: "string_format",
				abort: !1,
				...P(t)
			});
		}(Sp, e));
	},
	cuid2(e) {
		return this.check(/* @__PURE__ */ function(e, t) {
			return new e({
				type: "string",
				format: "cuid2",
				check: "string_format",
				abort: !1,
				...P(t)
			});
		}(Cp, e));
	},
	ulid(e) {
		return this.check(/* @__PURE__ */ function(e, t) {
			return new e({
				type: "string",
				format: "ulid",
				check: "string_format",
				abort: !1,
				...P(t)
			});
		}(wp, e));
	},
	base64(e) {
		return this.check(/* @__PURE__ */ function(e, t) {
			return new e({
				type: "string",
				format: "base64",
				check: "string_format",
				abort: !1,
				...P(t)
			});
		}(im, e));
	},
	base64url(e) {
		return this.check(/* @__PURE__ */ function(e, t) {
			return new e({
				type: "string",
				format: "base64url",
				check: "string_format",
				abort: !1,
				...P(t)
			});
		}(am, e));
	},
	xid(e) {
		return this.check(/* @__PURE__ */ function(e, t) {
			return new e({
				type: "string",
				format: "xid",
				check: "string_format",
				abort: !1,
				...P(t)
			});
		}(Tp, e));
	},
	ksuid(e) {
		return this.check(/* @__PURE__ */ function(e, t) {
			return new e({
				type: "string",
				format: "ksuid",
				check: "string_format",
				abort: !1,
				...P(t)
			});
		}(Ep, e));
	},
	ipv4(e) {
		return this.check(/* @__PURE__ */ function(e, t) {
			return new e({
				type: "string",
				format: "ipv4",
				check: "string_format",
				abort: !1,
				...P(t)
			});
		}(em, e));
	},
	ipv6(e) {
		return this.check(/* @__PURE__ */ function(e, t) {
			return new e({
				type: "string",
				format: "ipv6",
				check: "string_format",
				abort: !1,
				...P(t)
			});
		}(tm, e));
	},
	cidrv4(e) {
		return this.check(/* @__PURE__ */ function(e, t) {
			return new e({
				type: "string",
				format: "cidrv4",
				check: "string_format",
				abort: !1,
				...P(t)
			});
		}(nm, e));
	},
	cidrv6(e) {
		return this.check(/* @__PURE__ */ function(e, t) {
			return new e({
				type: "string",
				format: "cidrv6",
				check: "string_format",
				abort: !1,
				...P(t)
			});
		}(rm, e));
	},
	e164(e) {
		return this.check(/* @__PURE__ */ function(e, t) {
			return new e({
				type: "string",
				format: "e164",
				check: "string_format",
				abort: !1,
				...P(t)
			});
		}(om, e));
	},
	datetime(e) {
		return this.check(/* @__PURE__ */ function(e, t) {
			return new e({
				type: "string",
				format: "datetime",
				check: "string_format",
				offset: !1,
				local: !1,
				precision: null,
				...P(t)
			});
		}(fp, e));
	},
	date(e) {
		return this.check(/* @__PURE__ */ function(e, t) {
			return new e({
				type: "string",
				format: "date",
				check: "string_format",
				...P(t)
			});
		}(pp, e));
	},
	time(e) {
		return this.check(/* @__PURE__ */ function(e, t) {
			return new e({
				type: "string",
				format: "time",
				check: "string_format",
				precision: null,
				...P(t)
			});
		}(mp, e));
	},
	duration(e) {
		return this.check(/* @__PURE__ */ function(e, t) {
			return new e({
				type: "string",
				format: "duration",
				check: "string_format",
				...P(t)
			});
		}(hp, e));
	}
});
function U(e) {
	return /* @__PURE__ */ function(e, t) {
		return new e(cu({
			type: "string",
			...P(t)
		}));
	}(up, e);
}
var dp = /*@__PURE__*/ I("ZodStringFormat", (e, t) => {
	L.init(e, t), lp.init(e, t);
}), fp = /*@__PURE__*/ I("ZodISODateTime", (e, t) => {
	ms.init(e, t), dp.init(e, t);
}), pp = /*@__PURE__*/ I("ZodISODate", (e, t) => {
	hs.init(e, t), dp.init(e, t);
}), mp = /*@__PURE__*/ I("ZodISOTime", (e, t) => {
	gs.init(e, t), dp.init(e, t);
}), hp = /*@__PURE__*/ I("ZodISODuration", (e, t) => {
	_s.init(e, t), dp.init(e, t);
}), gp = /*@__PURE__*/ I("ZodEmail", (e, t) => {
	Eo.init(e, t), dp.init(e, t);
}), _p = /*@__PURE__*/ I("ZodGUID", (e, t) => {
	wo.init(e, t), dp.init(e, t);
}), vp = /*@__PURE__*/ I("ZodUUID", (e, t) => {
	To.init(e, t), dp.init(e, t);
}), yp = /*@__PURE__*/ I("ZodURL", (e, t) => {
	os.init(e, t), dp.init(e, t);
}), bp = /*@__PURE__*/ I("ZodEmoji", (e, t) => {
	ss.init(e, t), dp.init(e, t);
}), xp = /*@__PURE__*/ I("ZodNanoID", (e, t) => {
	cs.init(e, t), dp.init(e, t);
}), Sp = /*@__PURE__*/ I("ZodCUID", (e, t) => {
	ls.init(e, t), dp.init(e, t);
}), Cp = /*@__PURE__*/ I("ZodCUID2", (e, t) => {
	us.init(e, t), dp.init(e, t);
}), wp = /*@__PURE__*/ I("ZodULID", (e, t) => {
	ds.init(e, t), dp.init(e, t);
}), Tp = /*@__PURE__*/ I("ZodXID", (e, t) => {
	fs.init(e, t), dp.init(e, t);
}), Ep = /*@__PURE__*/ I("ZodKSUID", (e, t) => {
	ps.init(e, t), dp.init(e, t);
}), em = /*@__PURE__*/ I("ZodIPv4", (e, t) => {
	vs.init(e, t), dp.init(e, t);
}), tm = /*@__PURE__*/ I("ZodIPv6", (e, t) => {
	xs.init(e, t), dp.init(e, t);
}), nm = /*@__PURE__*/ I("ZodCIDRv4", (e, t) => {
	Ss.init(e, t), dp.init(e, t);
}), rm = /*@__PURE__*/ I("ZodCIDRv6", (e, t) => {
	Cs.init(e, t), dp.init(e, t);
}), im = /*@__PURE__*/ I("ZodBase64", (e, t) => {
	Es.init(e, t), dp.init(e, t);
}), am = /*@__PURE__*/ I("ZodBase64URL", (e, t) => {
	tc.init(e, t), dp.init(e, t);
}), om = /*@__PURE__*/ I("ZodE164", (e, t) => {
	nc.init(e, t), dp.init(e, t);
}), sm = /*@__PURE__*/ I("ZodJWT", (e, t) => {
	ic.init(e, t), dp.init(e, t);
}), cm = /*@__PURE__*/ I("ZodNumber", (e, t) => {
	ac.init(e, t), cp.init(e, t), e._zod.processJSONSchema = (t, n, r) => Sd(e, t, n, r), e.isFinite = !0;
}, /*@__PURE__*/ r({
	minValue: (e) => {
		let { minimum: t, exclusiveMinimum: n } = _d(e);
		return Math.max(t ?? -1e400, n ?? -1e400);
	},
	maxValue: (e) => {
		let { maximum: t, exclusiveMaximum: n } = _d(e);
		return Math.min(t ?? 1e400, n ?? 1e400);
	},
	isInt: (e) => {
		let { isInt: t, multipleOf: n } = _d(e);
		return !!t || !!n?.some(Number.isSafeInteger);
	},
	format: (e) => _d(e).format ?? null
}, {
	gt(e, t) {
		return this.check(/* @__PURE__ */ du(e, t));
	},
	gte(e, t) {
		return this.check(/* @__PURE__ */ fu(e, t));
	},
	min(e, t) {
		return this.check(/* @__PURE__ */ fu(e, t));
	},
	lt(e, t) {
		return this.check(/* @__PURE__ */ lu(e, t));
	},
	lte(e, t) {
		return this.check(/* @__PURE__ */ uu(e, t));
	},
	max(e, t) {
		return this.check(/* @__PURE__ */ uu(e, t));
	},
	int(e) {
		return this.check(dm(e));
	},
	safe(e) {
		return this.check(dm(e));
	},
	positive(e) {
		return this.check(/* @__PURE__ */ du(0, e));
	},
	nonnegative(e) {
		return this.check(/* @__PURE__ */ fu(0, e));
	},
	negative(e) {
		return this.check(/* @__PURE__ */ lu(0, e));
	},
	nonpositive(e) {
		return this.check(/* @__PURE__ */ uu(0, e));
	},
	multipleOf(e, t) {
		return this.check(/* @__PURE__ */ pu(e, t));
	},
	step(e, t) {
		return this.check(/* @__PURE__ */ pu(e, t));
	},
	finite() {
		return this;
	}
}));
function lm(e) {
	return /* @__PURE__ */ function(e, t) {
		return new e(cu({
			type: "number",
			checks: [],
			...P(t)
		}));
	}(cm, e);
}
var um = /*@__PURE__*/ I("ZodNumberFormat", (e, t) => {
	oc.init(e, t), cm.init(e, t);
});
function dm(e) {
	return /* @__PURE__ */ function(e, t) {
		return new e({
			type: "number",
			check: "number_format",
			abort: !1,
			format: "safeint",
			...P(t)
		});
	}(um, e);
}
var fm = /*@__PURE__*/ I("ZodBoolean", (e, t) => {
	sc.init(e, t), cp.init(e, t), e._zod.processJSONSchema = (t, n, r) => Cd(e, t, n, r);
});
function pm(e) {
	return /* @__PURE__ */ function(e, t) {
		return new e({
			type: "boolean",
			...P(t)
		});
	}(fm, e);
}
var mm = /*@__PURE__*/ I("ZodUndefined", (e, t) => {
	cc.init(e, t), cp.init(e, t), e._zod.processJSONSchema = (t, n, r) => Td(e, t, n, r);
}), hm = /*@__PURE__*/ I("ZodNull", (e, t) => {
	lc.init(e, t), cp.init(e, t), e._zod.processJSONSchema = (t, n, r) => wd(e, t, n, r);
}), gm = /*@__PURE__*/ I("ZodUnknown", (e, t) => {
	uc.init(e, t), cp.init(e, t), e._zod.processJSONSchema = (e, t, n) => void 0;
});
function _m() {
	return /* @__PURE__ */ function(e) {
		return new e({ type: "unknown" });
	}(gm);
}
var vm = /*@__PURE__*/ I("ZodNever", (e, t) => {
	dc.init(e, t), cp.init(e, t), e._zod.processJSONSchema = (t, n, r) => Ed(e, t, n, r);
}), ym = /*@__PURE__*/ I("ZodArray", (e, t) => {
	sp(), mc.init(e, t), cp.init(e, t), e._zod.processJSONSchema = (t, n, r) => rf(e, t, n, r), e.element = t.element;
}, {
	min(e, t) {
		return this.check(/* @__PURE__ */ hu(e, t));
	},
	nonempty(e) {
		return this.check(/* @__PURE__ */ hu(1, e));
	},
	max(e, t) {
		return this.check(/* @__PURE__ */ mu(e, t));
	},
	length(e, t) {
		return this.check(/* @__PURE__ */ gu(e, t));
	},
	unwrap() {
		return this.element;
	}
});
function bm(e, t) {
	return /* @__PURE__ */ function(e, t, n) {
		return new e({
			type: "array",
			element: t,
			...P(n)
		});
	}(ym, e, t);
}
var xm = /*@__PURE__*/ I("ZodObject", (e, t) => {
	sp(), bc.init(e, t), cp.init(e, t), e._zod.processJSONSchema = (t, n, r) => V(e, t, n, r), function(e, t, n, r) {
		let i = function(e, t) {
			let n = Object.getPrototypeOf(e);
			return t in n ? void 0 : n;
		}(e, t);
		i && Object.defineProperty(i, t, {
			configurable: !0,
			get() {
				let e = {
					configurable: !0,
					writable: !0,
					enumerable: r,
					value: void 0
				};
				return Object.defineProperty(this, t, e), e.value = n(this), Object.defineProperty(this, t, e), e.value;
			},
			set(e) {
				Object.defineProperty(this, t, {
					configurable: !0,
					writable: !0,
					enumerable: r,
					value: e
				});
			}
		});
	}(e, "shape", (e) => e._zod.def.shape, !1);
}, {
	keyof() {
		return function(e, t) {
			return new eh({
				type: "enum",
				entries: Array.isArray(e) ? Object.fromEntries(e.map((e) => [e, e])) : e,
				...P(t)
			});
		}(Object.keys(this._zod.def.shape));
	},
	catchall(e) {
		return this.clone(fn(this._zod.def, { catchall: e }));
	},
	passthrough() {
		return this.clone(fn(this._zod.def, { catchall: _m() }));
	},
	loose() {
		return this.clone(fn(this._zod.def, { catchall: _m() }));
	},
	strict() {
		return this.clone(fn(this._zod.def, { catchall: function(e) {
			return /* @__PURE__ */ function(e, t) {
				return new e({
					type: "never",
					...P(t)
				});
			}(vm, e);
		}() }));
	},
	strip() {
		return this.clone(fn(this._zod.def, { catchall: void 0 }));
	},
	extend(e) {
		return function(e, t) {
			if (!_n(t)) throw Error("Invalid input to extend: expected a plain object");
			let n = e._zod.def.checks;
			if (n && n.length > 0) {
				let n = N(e);
				for (let e of Reflect.ownKeys(t)) if (Object.getOwnPropertyDescriptor(n, e) !== void 0) throw Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
			}
			return xn(e, fn(e._zod.def, { shape: En(e, t) }));
		}(this, e);
	},
	safeExtend(e) {
		return function(e, t) {
			if (!_n(t)) throw Error("Invalid input to safeExtend: expected a plain object");
			return xn(e, fn(e._zod.def, { shape: En(e, t) }));
		}(this, e);
	},
	merge(e) {
		return function(e, t) {
			if (!t?._zod?.def) throw Error("Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.");
			if (e._zod.def.checks?.length) throw Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
			let n = {};
			return dn(n, e, Reflect.ownKeys(N(e))), dn(n, t, Reflect.ownKeys(N(t))), xn(e, fn(e._zod.def, {
				shape: n,
				get catchall() {
					return t._zod.def.catchall;
				},
				checks: t._zod.def.checks ?? []
			}));
		}(this, e);
	},
	pick(e) {
		return function(e, t) {
			let n = e._zod.def, r = n.checks;
			if (r && r.length > 0) throw Error(".pick() cannot be used on object schemas containing refinements");
			let i = {};
			return dn(i, e, Tn(e, t)), xn(e, fn(n, {
				shape: i,
				checks: []
			}));
		}(this, e);
	},
	omit(e) {
		return function(e, t) {
			let n = e._zod.def, r = n.checks;
			if (r && r.length > 0) throw Error(".omit() cannot be used on object schemas containing refinements");
			let i = new Set(Tn(e, t)), a = {};
			return dn(a, e, Reflect.ownKeys(N(e)).filter((e) => !i.has(e))), xn(e, fn(n, {
				shape: a,
				checks: []
			}));
		}(this, e);
	},
	partial(...e) {
		return er(nh, this, e[0]);
	},
	exactPartial(...e) {
		return er(ih, this, e[0], "exactPartial");
	},
	required(...e) {
		return function(e, t, n) {
			let r = n ? new Set(Tn(t, n)) : void 0, i = {};
			return dn(i, t, Reflect.ownKeys(N(t)), (t, n) => r && !r.has(n) ? t : new e({
				type: "nonoptional",
				innerType: t
			})), xn(t, fn(t._zod.def, { shape: i }));
		}(lh, this, e[0]);
	}
});
function Sm(e, t) {
	return new xm({
		type: "object",
		shape: e ?? {},
		...P(t)
	});
}
var Cm = /*@__PURE__*/ I("ZodUnion", (e, t) => {
	Sc.init(e, t), cp.init(e, t), e._zod.processJSONSchema = (t, n, r) => af(e, t, n, r), e.options = t.options;
});
function wm(e, t) {
	return new Cm({
		type: "union",
		options: e,
		...P(t)
	});
}
var Tm = /*@__PURE__*/ I("ZodIntersection", (e, t) => {
	Cc.init(e, t), cp.init(e, t), e._zod.processJSONSchema = (t, n, r) => of(e, t, n, r);
}), Em = /*@__PURE__*/ I("ZodRecord", (e, t) => {
	sp(), Ec.init(e, t), cp.init(e, t), e._zod.processJSONSchema = (t, n, r) => lf(e, t, n, r), e.keyType = t.keyType, e.valueType = t.valueType;
}), eh = /*@__PURE__*/ I("ZodEnum", (e, t) => {
	el.init(e, t), cp.init(e, t), e._zod.processJSONSchema = (t, n, r) => ef(e, t, n, r), e.enum = t.entries, e.options = [...e._zod.values];
	let n = new Set(Object.keys(t.entries));
	e.extract = (e, r) => {
		let i = {};
		for (let r of e) if (n.has(r)) i[r] = t.entries[r];
		else throw Error(`Key ${r} not found in enum`);
		return new eh({
			...t,
			checks: [],
			...P(r),
			entries: i
		});
	}, e.exclude = (e, r) => {
		let i = { ...t.entries };
		for (let t of e) if (n.has(t)) delete i[t];
		else throw Error(`Key ${t} not found in enum`);
		return new eh({
			...t,
			checks: [],
			...P(r),
			entries: i
		});
	};
}), th = /*@__PURE__*/ I("ZodTransform", (e, t) => {
	sp(), R.init(e, t), cp.init(e, t), e._zod.processJSONSchema = (t, n, r) => nf(e, t, n, r), e._zod.parse = (n, r) => {
		if (r.direction === "backward") throw new Tr(e.constructor.name);
		n.addIssue = (r) => {
			typeof r == "string" ? n.issues.push(fr(r, n.value, t)) : (r.fatal && (r.continue = !1), r.code ??= "custom", "input" in r || (r.input = n.value), r.inst ??= e, n.issues.push(fr(r)));
		};
		let i = t.transform(n.value, n);
		return i instanceof Promise ? i.then((e) => (n.value = e, n)) : (n.value = i, n);
	};
}), nh = /*@__PURE__*/ I("ZodOptional", (e, t) => {
	nl.init(e, t), cp.init(e, t), e._zod.processJSONSchema = (t, n, r) => yf(e, t, n, r), e.unwrap = () => e._zod.def.innerType;
});
function rh(e) {
	return new nh({
		type: "optional",
		innerType: e
	});
}
var ih = /*@__PURE__*/ I("ZodExactOptional", (e, t) => {
	rl.init(e, t), cp.init(e, t), e._zod.processJSONSchema = (t, n, r) => yf(e, t, n, r), e.unwrap = () => e._zod.def.innerType;
}), ah = /*@__PURE__*/ I("ZodNullable", (e, t) => {
	il.init(e, t), cp.init(e, t), e._zod.processJSONSchema = (t, n, r) => uf(e, t, n, r), e.unwrap = () => e._zod.def.innerType;
});
function oh(e) {
	return new ah({
		type: "nullable",
		innerType: e
	});
}
var sh = /*@__PURE__*/ I("ZodDefault", (e, t) => {
	al.init(e, t), cp.init(e, t), e._zod.processJSONSchema = (t, n, r) => mf(e, t, n, r), e.unwrap = () => e._zod.def.innerType, e.removeDefault = e.unwrap;
}), ch = /*@__PURE__*/ I("ZodPrefault", (e, t) => {
	sl.init(e, t), cp.init(e, t), e._zod.processJSONSchema = (t, n, r) => hf(e, t, n, r), e.unwrap = () => e._zod.def.innerType;
}), lh = /*@__PURE__*/ I("ZodNonOptional", (e, t) => {
	cl.init(e, t), cp.init(e, t), e._zod.processJSONSchema = (t, n, r) => df(e, t, n, r), e.unwrap = () => e._zod.def.innerType;
}), uh = /*@__PURE__*/ I("ZodCatch", (e, t) => {
	dl.init(e, t), cp.init(e, t), e._zod.processJSONSchema = (t, n, r) => gf(e, t, n, r), e.unwrap = () => e._zod.def.innerType, e.removeCatch = e.unwrap;
}), dh = /*@__PURE__*/ I("ZodPipe", (e, t) => {
	fl.init(e, t), cp.init(e, t), e._zod.processJSONSchema = (t, n, r) => _f(e, t, n, r), e.in = t.in, e.out = t.out;
});
function fh(e, t) {
	return new dh({
		type: "pipe",
		in: e,
		out: t
	});
}
var ph = /*@__PURE__*/ I("ZodReadonly", (e, t) => {
	ml.init(e, t), cp.init(e, t), e._zod.processJSONSchema = (t, n, r) => vf(e, t, n, r), e.unwrap = () => e._zod.def.innerType;
}), mh = /*@__PURE__*/ I("ZodCustom", (e, t) => {
	gl.init(e, t), cp.init(e, t), e._zod.processJSONSchema = (t, n, r) => tf(e, t, n, r);
});
function hh(e, t = {}) {
	return /* @__PURE__ */ function(e, t, n) {
		return new e({
			type: "custom",
			check: "custom",
			fn: t,
			...P(n)
		});
	}(mh, e, t);
}
// node_modules/zod/v4/classic/coerce.js
function gh(e) {
	return /* @__PURE__ */ function(e, t) {
		return new e(cu({
			type: "number",
			coerce: !0,
			checks: [],
			...P(t)
		}));
	}(cm, e);
}
// frontend/ai-assistant/src/types.ts
var _h = t(), vh = {
	courseId: null,
	topic: "",
	learningObjectives: [],
	difficulty: "",
	questionCount: null,
	language: "English",
	questionTypeDistribution: {
		multipleChoice: 0,
		trueFalse: 0,
		shortAnswer: 0,
		essay: 0,
		coding: 0
	},
	useIndexedMaterialOnly: !1,
	includeExplanations: !0,
	timeLimitMinutes: null,
	tags: [],
	specialInstructions: "",
	missingRequiredFields: [
		"courseId",
		"topic",
		"questionCount",
		"questionTypeDistribution"
	],
	readinessStatus: "gathering_requirements",
	materialScope: "general_knowledge_allowed",
	materialIds: [],
	scoringPreferences: ""
}, 
// frontend/ai-assistant/src/schemas.ts
yh = function(e, t, n) {
	return !t || !t._zod ? new Em({
		type: "record",
		keyType: U(),
		valueType: e,
		...P(t)
	}) : new Em({
		type: "record",
		keyType: e,
		valueType: t,
		...P(n)
	});
}(U(), _m()), bh = wm([
	U(),
	lm(),
	pm()
]).transform(String), W = wm([lm(), U()]).transform((e) => Number(e)), xh = wm([
	lm(),
	U(),
	function(e) {
		return /* @__PURE__ */ function(e, t) {
			return new e({
				type: "null",
				...P(t)
			});
		}(hm, e);
	}(),
	function(e) {
		return /* @__PURE__ */ function(e, t) {
			return new e({
				type: "undefined",
				...P(t)
			});
		}(mm, e);
	}()
]).transform((e) => e == null || e === "" ? null : Number(e)), Sh = wm([U(), Sm({
	label: U().optional(),
	value: U().optional()
}).passthrough()]), Ch = Sm({
	id: wm([lm(), U()]).optional(),
	sender: U().optional(),
	senderType: U().optional(),
	role: U().optional(),
	content: U().optional(),
	safeMessageContent: U().optional(),
	messageType: U().optional(),
	createdAt: U().optional(),
	status: U().optional(),
	quickReplies: bm(Sh).optional(),
	metadata: yh.optional()
}).passthrough(), wh = wm([U(), Sm({
	id: wm([lm(), U()]).optional(),
	materialId: W.optional(),
	chunkId: W.optional(),
	label: U().optional(),
	sourceLabel: U().optional(),
	excerpt: U().optional(),
	content: U().optional()
}).passthrough()]), Th = Sm({
	id: wm([lm(), U()]).optional(),
	type: U().optional(),
	text: U().optional(),
	prompt: U().optional(),
	options: bm(bh).optional(),
	correctAnswer: bh.optional(),
	explanation: U().optional(),
	difficulty: U().optional(),
	learningObjective: U().optional(),
	points: wm([lm(), U()]).optional(),
	sourceReferences: bm(wh).optional(),
	sources: bm(wh).optional(),
	sourceHint: U().optional(),
	validationStatus: U().optional()
}).passthrough(), Eh = Sm({
	id: xh.optional(),
	draftId: xh.optional(),
	quizId: xh.optional(),
	title: U().optional(),
	description: U().optional(),
	difficulty: U().optional(),
	status: U().optional(),
	questions: bm(Th).optional(),
	updatedAt: U().optional(),
	draft: Sm({
		quizId: xh.optional(),
		title: U().optional(),
		description: U().optional(),
		difficulty: U().optional(),
		status: U().optional(),
		questions: bm(Th).optional(),
		updatedAt: U().optional()
	}).passthrough().optional()
}).passthrough(), eg = Sm({
	multipleChoice: gh().optional(),
	multiple_choice: gh().optional(),
	trueFalse: gh().optional(),
	true_false: gh().optional(),
	shortAnswer: gh().optional(),
	short_answer: gh().optional(),
	essay: gh().optional(),
	coding: gh().optional()
}).passthrough(), tg = Sm({
	courseId: xh.optional(),
	topic: U().optional(),
	learningObjectives: bm(bh).optional(),
	difficulty: U().optional(),
	questionCount: xh.optional(),
	language: U().optional(),
	questionTypeDistribution: eg.optional(),
	useIndexedMaterialOnly: pm().optional(),
	includeExplanations: pm().optional(),
	timeLimitMinutes: xh.optional(),
	tags: bm(bh).optional(),
	specialInstructions: U().optional(),
	additionalInstructions: U().optional(),
	missingRequiredFields: bm(bh).optional(),
	readinessStatus: U().optional(),
	materialScope: U().optional(),
	materialMode: U().optional(),
	materialIds: bm(W).optional(),
	scoringPreferences: wm([U(), yh]).optional(),
	gradingPreferences: U().optional(),
	gradingOrScoringPreferences: U().optional()
}).passthrough(), ng = Sm({
	status: U().optional(),
	stage: U().optional(),
	currentStage: U().optional(),
	progressStage: U().optional(),
	message: U().optional(),
	canCancel: pm().optional(),
	startedAt: U().optional(),
	updatedAt: U().optional()
}).passthrough(), rg = Sm({
	title: U().optional(),
	questions: bm(_m()).optional(),
	draft: Sm({
		title: U().optional(),
		questions: bm(_m()).optional()
	}).passthrough().optional()
}).passthrough(), ig = Sm({
	id: W.optional(),
	revisionId: W.optional(),
	revisionNumber: W.optional(),
	revisionType: U().optional(),
	requestText: U().optional(),
	status: U().optional(),
	summary: U().optional(),
	changes: bm(bh).optional(),
	destructive: pm().optional(),
	metadata: yh.optional(),
	beforeSnapshot: _m().optional(),
	proposedSnapshot: _m().optional(),
	beforeData: _m().optional(),
	afterData: _m().optional(),
	preview: _m().optional(),
	appliedAt: U().optional(),
	createdAt: U().optional()
}).passthrough(), ag = Sm({
	id: W.optional(),
	conversationId: W.optional(),
	title: U().optional(),
	status: U().optional(),
	courseId: xh.optional(),
	createdAt: U().optional(),
	updatedAt: U().optional(),
	messageCount: gh().optional(),
	draftId: xh.optional(),
	plan: tg.optional(),
	messages: bm(Ch).optional(),
	suggestedReplies: bm(Sh).optional(),
	draft: Eh.nullable().optional(),
	generation: ng.nullable().optional(),
	pendingRevision: ig.nullable().optional(),
	revision: ig.nullable().optional(),
	revisions: bm(ig).optional()
}).passthrough();
function og(e, t) {
	let n = yh.safeParse(e);
	if (!n.success) return e;
	for (let e of t) if (n.data[e] !== void 0) return n.data[e];
	return e;
}
function sg(e) {
	return e.flatMap((e, t) => {
		let n = Sh.safeParse(e);
		if (!n.success) return [];
		if (typeof n.data == "string") return [{
			label: n.data,
			value: n.data
		}];
		let r = n.data.value || n.data.label || "";
		return r ? [{
			label: n.data.label || r,
			value: r
		}] : [];
	}).map((e, t) => ({
		...e,
		key: `${t}-${e.value}`
	})).map(({ label: e, value: t }) => ({
		label: e,
		value: t
	}));
}
function cg(e, t = 0) {
	let n = Ch.parse(e), r = n.status === "failed" ? "failed" : n.status === "pending" ? "pending" : "sent";
	return {
		id: n.id ?? `message-${t}`,
		sender: function(e) {
			let t = String(e.senderType || e.sender || e.role || "assistant").toLowerCase();
			return [
				"user",
				"teacher",
				"admin",
				"human"
			].includes(t) ? "user" : t === "system" ? "system" : "assistant";
		}(n),
		content: n.content || n.safeMessageContent || "",
		messageType: n.messageType || "text",
		createdAt: n.createdAt || "",
		status: r,
		quickReplies: function(e) {
			let t = Array.isArray(e.metadata?.quickReplies) ? e.metadata.quickReplies : [];
			return sg(e.quickReplies || t);
		}(n)
	};
}
function lg(e, t) {
	let n = wh.parse(e);
	return typeof n == "string" ? {
		id: `source-${t}`,
		label: n
	} : {
		id: n.id ?? `source-${t}`,
		materialId: n.materialId,
		chunkId: n.chunkId,
		label: n.label || n.sourceLabel || `Source ${t + 1}`,
		excerpt: n.excerpt || n.content
	};
}
function ug(e) {
	let t = Th.parse(e), n = t.sourceReferences || t.sources || (t.sourceHint ? [t.sourceHint] : []), r = Number(t.points ?? 1);
	return {
		id: t.id,
		type: t.type || "multiple_choice",
		text: t.text || t.prompt || "",
		options: t.options || [],
		correctAnswer: t.correctAnswer || "",
		explanation: t.explanation || "",
		difficulty: t.difficulty || "medium",
		learningObjective: t.learningObjective || "",
		points: Number.isFinite(r) && r > 0 ? r : 1,
		sourceReferences: n.map(lg),
		validationStatus: t.validationStatus || "valid"
	};
}
function dg(e) {
	if (!e) return null;
	let t = ng.parse(og(e, ["generation"]));
	return {
		status: t.status || "generating",
		stage: t.stage || t.currentStage || t.progressStage || "",
		message: t.message || "",
		canCancel: t.canCancel ?? t.status === "generating",
		startedAt: t.startedAt || "",
		updatedAt: t.updatedAt || ""
	};
}
function fg(e) {
	if (!e) return {
		title: "",
		questionCount: null,
		questions: null
	};
	let t = rg.safeParse(e);
	if (!t.success) return {
		title: "",
		questionCount: null,
		questions: null
	};
	let n = t.data.draft, r = t.data.questions || n?.questions || null;
	return {
		title: t.data.title || n?.title || "",
		questionCount: r ? r.length : null,
		questions: r
	};
}
function pg(e) {
	if (Array.isArray(e)) return e.map(pg);
	let t = yh.safeParse(e);
	return t.success ? Object.fromEntries(Object.keys(t.data).sort().map((e) => [e, pg(t.data[e])])) : e;
}
function mg(e) {
	let t = yh.safeParse(e);
	if (!t.success) return "";
	let n = t.data.id ?? t.data.questionId;
	return typeof n == "string" || typeof n == "number" ? String(n) : "";
}
function hg(e, t) {
	return JSON.stringify(pg(e)) === JSON.stringify(pg(t));
}
function gg(e, t) {
	let n = Number(e?.[t]);
	return Number.isSafeInteger(n) && n >= 0 ? n : null;
}
function _g(e, t = !1) {
	if (function(e) {
		let t = String(e.status || "").toLowerCase(), n = e.metadata?.applied;
		return !!e.appliedAt?.trim() || n === !0 || n === "true" || [
			"applied",
			"accepted",
			"completed"
		].includes(t);
	}(e)) return !1;
	let n = String(e.status || "").toLowerCase(), r = e.metadata || {};
	return r.requiresConfirmation === !0 || r.previewOnly === !0 ? !0 : r.draftOnly === !0 || e.revisionType === "initial_generation" ? !1 : [
		"preview",
		"pending",
		"pending_confirmation",
		"awaiting_confirmation",
		"unapplied"
	].includes(n) ? e.revisionType !== "whole_quiz_revision" || r.requiresConfirmation === !0 : t;
}
function vg(e) {
	if (!e) return null;
	let t = yh.safeParse(e), n = t.success ? t.data.preview : void 0, r = og(e, ["revision", "pendingRevision"]), i = ig.safeParse(r);
	if (!i.success) return null;
	let a = i.data.id ?? i.data.revisionId;
	if (!a) return null;
	let o = fg(i.data.beforeSnapshot || i.data.beforeData), s = fg(i.data.proposedSnapshot || i.data.afterData || i.data.preview || n), c = function(e, t) {
		if (!e || !t) return {
			changed: null,
			removed: null,
			added: null
		};
		let n = e.map(mg), r = t.map(mg);
		if (n.length > 0 && r.length > 0 && n.every(Boolean) && r.every(Boolean) && new Set(n).size === n.length && new Set(r).size === r.length) {
			let i = new Map(n.map((t, n) => [t, e[n]])), a = new Map(r.map((e, n) => [e, t[n]])), o = n.filter((e) => !a.has(e)).length, s = r.filter((e) => !i.has(e)).length;
			return {
				changed: n.filter((e) => a.has(e) && !hg(i.get(e), a.get(e))).length,
				removed: o,
				added: s
			};
		}
		let i = Math.min(e.length, t.length), a = 0;
		for (let n = 0; n < i; n += 1) hg(e[n], t[n]) || (a += 1);
		return {
			changed: a,
			removed: Math.max(0, e.length - t.length),
			added: Math.max(0, t.length - e.length)
		};
	}(o.questions, s.questions), l = Array.isArray(i.data.metadata?.questionIndexes) ? new Set(i.data.metadata.questionIndexes.map(Number).filter((e) => Number.isSafeInteger(e) && e >= 0)).size : null, u = c.changed ?? l ?? gg(i.data.metadata, "changedQuestionCount"), d = c.removed ?? gg(i.data.metadata, "removedQuestionCount") ?? (o.questionCount !== null && s.questionCount !== null ? Math.max(0, o.questionCount - s.questionCount) : null), f = c.added ?? gg(i.data.metadata, "addedQuestionCount") ?? (o.questionCount !== null && s.questionCount !== null ? Math.max(0, s.questionCount - o.questionCount) : null), p = s.title || o.title;
	return {
		id: a,
		revisionNumber: i.data.revisionNumber ?? null,
		revisionType: i.data.revisionType || "",
		requestText: i.data.requestText || "",
		status: i.data.status || "preview",
		summary: i.data.summary || (i.data.requestText ? `Requested change: ${i.data.requestText}` : "Review the proposed quiz changes."),
		changes: i.data.changes || [],
		destructive: i.data.destructive ?? !!d,
		beforeSnapshot: {
			title: o.title,
			questionCount: o.questionCount
		},
		proposedSnapshot: {
			title: p,
			questionCount: s.questionCount
		},
		changedQuestionCount: u,
		removedQuestionCount: d,
		addedQuestionCount: f,
		createdAt: i.data.createdAt || ""
	};
}
function yg(e) {
	let t = ag.parse(e), n = t.id ?? t.conversationId;
	if (!n) throw Error("AI conversation response is missing an id.");
	return {
		id: n,
		title: t.title || "New quiz conversation",
		status: t.status || t.plan?.readinessStatus || "gathering_requirements",
		courseId: t.courseId ?? t.plan?.courseId ?? null,
		createdAt: t.createdAt || "",
		updatedAt: t.updatedAt || "",
		messageCount: t.messageCount ?? t.messages?.length ?? 0,
		draftId: t.draftId ?? t.draft?.id ?? t.draft?.draftId ?? null
	};
}
function bg(e) {
	let t = og(e, ["conversation"]), n = ag.parse(t), r = yg(n), i = n.pendingRevision || n.revision, a = i && _g(i, !!n.pendingRevision) ? vg(i) : function(e) {
		let t = e.map((e, t) => ({
			raw: e,
			index: t
		})).filter(({ raw: e }) => _g(e)).sort((e, t) => {
			let n = Number(t.raw.revisionNumber || 0) - Number(e.raw.revisionNumber || 0);
			if (n) return n;
			let r = Date.parse(t.raw.createdAt || "") - Date.parse(e.raw.createdAt || "");
			return Number.isFinite(r) && r ? r : e.index - t.index;
		})[0]?.raw;
		return t ? vg(t) : null;
	}(n.revisions || []);
	return {
		...r,
		plan: function(e) {
			let t = tg.parse(e || {}), n = t.questionTypeDistribution || {}, r = t.materialScope || (t.materialMode === "general_model_knowledge_allowed" ? "general_knowledge_allowed" : t.materialMode), i = [
				"course_material_only",
				"course_material_preferred",
				"general_knowledge_allowed"
			].includes(String(r)) ? r : t.useIndexedMaterialOnly ? "course_material_only" : vh.materialScope, a = t.scoringPreferences ?? t.gradingPreferences ?? t.gradingOrScoringPreferences, o = typeof a == "string" ? a : a ? JSON.stringify(a) : "";
			return {
				...vh,
				courseId: t.courseId ?? vh.courseId,
				topic: t.topic ?? vh.topic,
				learningObjectives: t.learningObjectives ?? [],
				difficulty: [
					"easy",
					"medium",
					"hard",
					"mixed"
				].includes(String(t.difficulty)) ? t.difficulty : vh.difficulty,
				questionCount: t.questionCount ?? vh.questionCount,
				language: t.language ?? vh.language,
				questionTypeDistribution: {
					multipleChoice: Math.max(0, Number(n.multipleChoice ?? n.multiple_choice ?? 0)),
					trueFalse: Math.max(0, Number(n.trueFalse ?? n.true_false ?? 0)),
					shortAnswer: Math.max(0, Number(n.shortAnswer ?? n.short_answer ?? 0)),
					essay: Math.max(0, Number(n.essay ?? 0)),
					coding: Math.max(0, Number(n.coding ?? 0))
				},
				useIndexedMaterialOnly: t.useIndexedMaterialOnly ?? i === "course_material_only",
				includeExplanations: t.includeExplanations ?? !0,
				timeLimitMinutes: t.timeLimitMinutes ?? null,
				tags: t.tags ?? [],
				specialInstructions: t.specialInstructions ?? t.additionalInstructions ?? "",
				missingRequiredFields: t.missingRequiredFields ?? [],
				readinessStatus: t.readinessStatus || "gathering_requirements",
				materialScope: i,
				materialIds: t.materialIds ?? [],
				scoringPreferences: o
			};
		}(n.plan || {}),
		messages: (n.messages || []).map(cg),
		suggestedReplies: sg(n.suggestedReplies || []),
		draft: function(e) {
			if (e == null) return null;
			let t = Eh.parse(e), n = t.draft || {}, r = String(t.difficulty || n.difficulty || "medium").trim().toLowerCase(), i = [
				"easy",
				"medium",
				"hard",
				"mixed"
			].includes(r) ? r : "medium";
			return {
				id: t.id ?? t.draftId ?? null,
				quizId: t.quizId ?? n.quizId ?? null,
				title: t.title || n.title || "Untitled quiz draft",
				description: t.description || n.description || "",
				difficulty: i,
				status: t.status || n.status || "draft",
				questions: (t.questions || n.questions || []).map(ug),
				updatedAt: t.updatedAt || n.updatedAt || ""
			};
		}(n.draft),
		generation: dg(n.generation),
		pendingRevision: a
	};
}
var xg = Sm({
	id: W,
	code: U().optional(),
	title: U().optional(),
	name: U().optional()
}).passthrough(), Sg = Sm({
	id: W,
	courseId: W,
	originalName: U().optional(),
	name: U().optional(),
	byteSize: gh().optional(),
	chunkCount: gh().optional(),
	status: U().optional(),
	createdAt: U().optional(),
	errorMessage: U().optional(),
	error: U().optional()
}).passthrough(), Cg = Sm({
	enabled: pm().optional(),
	configured: pm().optional(),
	conversationApiVersion: W.optional(),
	source: U().optional(),
	endpoint: U().optional(),
	maskedApiKey: U().optional(),
	chatDeployment: U().optional(),
	embeddingDeployment: U().optional(),
	apiVersion: U().optional(),
	message: U().optional()
}).passthrough();
function wg(e) {
	let t = Cg.parse(og(e, ["settings"]));
	return {
		enabled: t.enabled ?? !0,
		configured: t.configured ?? !1,
		conversationApiVersion: Number.isFinite(t.conversationApiVersion) ? t.conversationApiVersion : 0,
		source: t.source || "none",
		endpoint: t.endpoint || "",
		maskedApiKey: t.maskedApiKey || "",
		chatDeployment: t.chatDeployment || "",
		embeddingDeployment: t.embeddingDeployment || "",
		apiVersion: t.apiVersion || "",
		message: t.message || ""
	};
}
function Tg(e) {
	let t = yh.parse(e), n = t.conversation || (t.id || t.conversationId ? t : null), r = null;
	if (n) {
		let e = ag.safeParse(n);
		e.success && (e.data.id || e.data.conversationId) && (r = bg(e.data));
	}
	let i = t.message && typeof t.message == "object" ? Ch.safeParse(t.message) : null;
	return {
		conversation: r,
		revision: vg(t.revision || t.pendingRevision ? {
			revision: t.revision || t.pendingRevision,
			preview: t.preview
		} : null),
		message: i?.success ? cg(i.data) : null,
		notice: typeof t.message == "string" ? t.message : typeof t.notice == "string" ? t.notice : ""
	};
}
function G(e) {
	return yh.parse(e);
}
// frontend/ai-assistant/src/components/Modal.tsx
var Eg = "a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex=\"-1\"])";
function e_({ title: e, description: t, onClose: n, size: r = "normal", children: i }) {
	let a = g.useId(), o = g.useId(), s = g.useRef(null), c = g.useRef(null);
	return g.useEffect(() => {
		c.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
		let e = s.current;
		(e?.querySelector(Eg) || e)?.focus();
		let t = (e) => {
			e.key === "Escape" && (e.preventDefault(), n());
		};
		return document.addEventListener("keydown", t), () => {
			document.removeEventListener("keydown", t), c.current?.focus();
		};
	}, [n]), /* @__PURE__ */ b.jsx("div", {
		className: "aiw-modal-backdrop",
		onMouseDown: (e) => {
			e.currentTarget === e.target && n();
		},
		children: /* @__PURE__ */ b.jsxs("div", {
			ref: s,
			className: `aiw-modal aiw-modal--${r}`,
			role: "dialog",
			"aria-modal": "true",
			"aria-labelledby": a,
			"aria-describedby": t ? o : void 0,
			tabIndex: -1,
			onKeyDown: (e) => {
				if (e.key !== "Tab" || !s.current) return;
				let t = Array.from(s.current.querySelectorAll(Eg)).filter((e) => !e.hidden);
				if (!t.length) {
					e.preventDefault(), s.current.focus();
					return;
				}
				let n = t[0], r = t[t.length - 1];
				e.shiftKey && document.activeElement === n ? (e.preventDefault(), r.focus()) : !e.shiftKey && document.activeElement === r && (e.preventDefault(), n.focus());
			},
			children: [/* @__PURE__ */ b.jsxs("header", {
				className: "aiw-modal__header",
				children: [/* @__PURE__ */ b.jsxs("div", { children: [/* @__PURE__ */ b.jsx("h2", {
					id: a,
					children: e
				}), t ? /* @__PURE__ */ b.jsx("p", {
					id: o,
					children: t
				}) : null] }), /* @__PURE__ */ b.jsx("button", {
					className: "aiw-icon-button",
					type: "button",
					onClick: n,
					"aria-label": "Close dialog",
					children: "×"
				})]
			}), /* @__PURE__ */ b.jsx("div", {
				className: "aiw-modal__body",
				children: i
			})]
		})
	});
}
// frontend/ai-assistant/src/components/AzureSettingsDialog.tsx
var t_ = {
	endpoint: "",
	apiKey: "",
	chatDeployment: "",
	embeddingDeployment: "",
	apiVersion: ""
};
function n_(e, t) {
	return typeof e == "boolean" ? e ? `${t} deployment connected.` : `${t} deployment failed.` : !e || typeof e != "object" ? "" : typeof e.message == "string" && e.message.trim() ? e.message.trim() : e.skipped === !0 ? `${t} deployment was skipped.` : e.ok === !0 ? `${t} deployment connected.` : `${t} deployment failed.`;
}
function r_({ client: e, onClose: t, onToast: n }) {
	let r = S(), [i, a] = g.useState(t_), [o, s] = g.useState(""), c = Tt({
		queryKey: ["ai", "settings"],
		queryFn: e.getSettings
	});
	g.useEffect(() => {
		let e = c.data;
		e && a((t) => ({
			...t,
			endpoint: e.endpoint,
			chatDeployment: e.chatDeployment,
			embeddingDeployment: e.embeddingDeployment,
			apiVersion: e.apiVersion
		}));
	}, [c.data]);
	let l = Et({
		mutationFn: () => e.saveSettings(i),
		onSuccess: async () => {
			await r.invalidateQueries({ queryKey: ["ai", "settings"] }), n("Private Azure settings saved.", "success"), t();
		},
		onError: (e) => n(e instanceof Error ? e.message : "Could not save Azure settings.", "error")
	}), u = Et({
		mutationFn: () => e.testSettings(i),
		onSuccess: (e) => {
			let t = n_(e.chat, "Chat"), n = n_(e.embeddings, "Embedding");
			s([t, n].filter(Boolean).join(" "));
		},
		onError: (e) => s(e instanceof Error ? e.message : "Connection test failed.")
	}), d = (e, t) => {
		a((n) => ({
			...n,
			[e]: t
		})), s("");
	}, f = (e) => {
		e.preventDefault(), l.mutate();
	}, p = c.data?.configured ?? !1;
	return /* @__PURE__ */ b.jsxs(e_, {
		title: "Private Azure settings",
		description: "Credentials stay on the LMS server. Saved API keys are never returned to this browser.",
		onClose: t,
		children: [
			c.isLoading ? /* @__PURE__ */ b.jsx("p", {
				role: "status",
				children: "Loading settings…"
			}) : null,
			c.isError ? /* @__PURE__ */ b.jsxs("div", {
				className: "aiw-inline-error",
				role: "alert",
				children: [/* @__PURE__ */ b.jsx("span", { children: "Settings could not be loaded." }), /* @__PURE__ */ b.jsx("button", {
					type: "button",
					onClick: () => c.refetch(),
					children: "Retry"
				})]
			}) : null,
			/* @__PURE__ */ b.jsxs("form", {
				className: "aiw-dialog-form",
				onSubmit: f,
				children: [
					/* @__PURE__ */ b.jsxs("label", {
						className: "aiw-field",
						children: [/* @__PURE__ */ b.jsx("span", { children: "Azure endpoint" }), /* @__PURE__ */ b.jsx("input", {
							type: "url",
							required: !0,
							value: i.endpoint,
							onChange: (e) => d("endpoint", e.target.value),
							placeholder: "https://your-resource.openai.azure.com"
						})]
					}),
					/* @__PURE__ */ b.jsxs("label", {
						className: "aiw-field",
						children: [/* @__PURE__ */ b.jsxs("span", { children: ["API key", c.data?.maskedApiKey ? /* @__PURE__ */ b.jsxs("small", { children: ["saved · ", c.data.maskedApiKey] }) : null] }), /* @__PURE__ */ b.jsx("input", {
							type: "password",
							autoComplete: "new-password",
							required: !p,
							value: i.apiKey,
							onChange: (e) => d("apiKey", e.target.value),
							placeholder: p ? "Leave blank to keep saved key" : "Enter your private key"
						})]
					}),
					/* @__PURE__ */ b.jsxs("div", {
						className: "aiw-field-row",
						children: [/* @__PURE__ */ b.jsxs("label", {
							className: "aiw-field",
							children: [/* @__PURE__ */ b.jsx("span", { children: "Chat deployment" }), /* @__PURE__ */ b.jsx("input", {
								required: !0,
								value: i.chatDeployment,
								onChange: (e) => d("chatDeployment", e.target.value)
							})]
						}), /* @__PURE__ */ b.jsxs("label", {
							className: "aiw-field",
							children: [/* @__PURE__ */ b.jsx("span", { children: "Embedding deployment" }), /* @__PURE__ */ b.jsx("input", {
								value: i.embeddingDeployment,
								onChange: (e) => d("embeddingDeployment", e.target.value),
								placeholder: "Required for materials"
							})]
						})]
					}),
					/* @__PURE__ */ b.jsxs("label", {
						className: "aiw-field",
						children: [/* @__PURE__ */ b.jsx("span", { children: "API version" }), /* @__PURE__ */ b.jsx("input", {
							required: !0,
							value: i.apiVersion,
							onChange: (e) => d("apiVersion", e.target.value),
							placeholder: "2024-10-21"
						})]
					}),
					/* @__PURE__ */ b.jsxs("div", {
						className: "aiw-security-note",
						children: [/* @__PURE__ */ b.jsx("strong", { children: "Private by design" }), /* @__PURE__ */ b.jsx("span", { children: "Azure calls run on the backend. The browser receives configuration status only." })]
					}),
					o ? /* @__PURE__ */ b.jsx("p", {
						className: "aiw-test-result",
						role: "status",
						children: o
					}) : null,
					/* @__PURE__ */ b.jsxs("div", {
						className: "aiw-dialog-actions aiw-dialog-actions--split",
						children: [/* @__PURE__ */ b.jsx("button", {
							className: "aiw-button aiw-button--quiet",
							type: "button",
							onClick: () => u.mutate(),
							disabled: u.isPending || !i.endpoint || !i.chatDeployment || !i.apiVersion,
							children: u.isPending ? "Testing…" : "Test connection"
						}), /* @__PURE__ */ b.jsxs("div", { children: [/* @__PURE__ */ b.jsx("button", {
							className: "aiw-button aiw-button--quiet",
							type: "button",
							onClick: t,
							children: "Cancel"
						}), /* @__PURE__ */ b.jsx("button", {
							className: "aiw-button aiw-button--primary",
							type: "submit",
							disabled: l.isPending,
							children: l.isPending ? "Saving…" : "Save settings"
						})] })]
					})
				]
			})
		]
	});
}
// frontend/ai-assistant/src/utils.ts
var i_ = {
	gathering_requirements: "Gathering requirements",
	ready_to_generate: "Ready to generate",
	generating: "Generating",
	generation_failed: "Generation failed",
	review_required: "Review required",
	draft_saved: "Draft saved",
	published: "Published"
}, a_ = {
	validating_quiz_plan: "Validating quiz plan",
	retrieving_course_material: "Retrieving course material",
	selecting_source_passages: "Selecting source passages",
	generating_questions: "Generating questions",
	validating_generated_output: "Validating generated output",
	saving_draft: "Saving draft",
	opening_review_workspace: "Opening review workspace"
};
function o_(e) {
	return e ? i_[e] || e.replaceAll("_", " ") : "Gathering requirements";
}
function s_(e) {
	return e ? a_[e] || e.replaceAll("_", " ") : "Preparing generation";
}
function c_(e) {
	let t = e.trim();
	if (!t) return "";
	let n = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(t);
	return /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(t) && !n ? `${t.replace(" ", "T")}Z` : t;
}
function l_(e) {
	let t = [];
	e.courseId || t.push("courseId"), e.topic.trim() || t.push("topic"), e.difficulty || t.push("difficulty"), (!e.questionCount || e.questionCount < 1) && t.push("questionCount"), e.language.trim() || t.push("language");
	let n = Object.values(e.questionTypeDistribution).reduce((e, t) => e + Number(t || 0), 0);
	(n < 1 || e.questionCount && n !== e.questionCount) && t.push("questionTypeDistribution");
	let r = e.missingRequiredFields.filter((t) => t === "courseId" ? !e.courseId : t === "topic" ? !e.topic.trim() : t === "difficulty" ? !e.difficulty : t === "questionCount" ? !e.questionCount : t === "language" ? !e.language.trim() : t === "questionTypeDistribution" || t === "questionTypes" ? n < 1 || !!(e.questionCount && n !== e.questionCount) : !0);
	return [.../* @__PURE__ */ new Set([...t, ...r])];
}
function u_(e) {
	return l_(e).length === 0;
}
function d_(e) {
	return {
		courseId: "course",
		topic: "topic",
		difficulty: "difficulty",
		questionCount: "question count",
		questionTypeDistribution: "question types",
		questionTypes: "question types",
		language: "language",
		learningObjectives: "learning objectives"
	}[e] || e.replaceAll("_", " ");
}
// frontend/ai-assistant/src/suggestions.ts
var f_ = {
	multipleChoice: {
		short: "MCQ",
		full: "multiple-choice"
	},
	trueFalse: {
		short: "true/false",
		full: "true/false"
	},
	shortAnswer: {
		short: "short answer",
		full: "short-answer"
	},
	essay: {
		short: "essay",
		full: "essay"
	},
	coding: {
		short: "coding",
		full: "coding"
	}
}, p_ = /\b(?:algorithm|code|coding|computer|data structure|database|javascript|java|program|python|software|web)\b/i, m_ = 5;
function h_(e, t) {
	let n = String(e || "").replace(/https?:\/\/\S+/gi, "").replace(/<[^>]*>/g, " ").replace(/[<>\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
	if (n.length <= t) return n;
	let r = n.slice(0, t + 1), i = r.lastIndexOf(" ");
	return `${r.slice(0, i > t * .6 ? i : t).trim()}…`;
}
function g_(e) {
	return h_(e.originalName.replace(/\.(?:docx|md|pdf|txt)$/i, "").replace(/[_-]+/g, " "), 54) || `Material ${e.id}`;
}
function __(e) {
	return e ? h_(`${e.code} — ${e.title}`, 72) : "the selected course";
}
function v_({ detail: e, plan: t, courses: n, materials: r }) {
	if (!e) return function(e) {
		if (!e.length) return [
			{
				label: "Create a concept-check quiz",
				value: "Create a medium concept-check quiz and help me choose its course and topic."
			},
			{
				label: "Build a mixed assessment",
				value: "Build a 10-question mixed assessment with explanations and help me complete the plan."
			},
			{
				label: "Design a source-grounded quiz",
				value: "Design a quiz grounded in my selected course materials."
			}
		];
		if (e.length === 1) {
			let t = __(e[0]);
			return [
				{
					label: `Concept check for ${h_(e[0].code, 24)}`,
					value: `Create a medium concept-check quiz for ${t}.`
				},
				{
					label: `Mixed quiz for ${h_(e[0].code, 24)}`,
					value: `Build a 10-question mixed quiz for ${t} with explanations.`
				},
				{
					label: `Use ${h_(e[0].code, 24)} materials`,
					value: `Create a quiz for ${t} using its indexed course materials.`
				}
			];
		}
		return e.slice(0, 4).map((e, t) => ({
			label: `Quiz for ${h_(e.code, 24)}`,
			value: t % 2 ? `Create a 10-question mixed quiz for ${__(e)}.` : `Create a medium concept-check quiz for ${__(e)}.`
		}));
	}(n);
	let i = [], a = /* @__PURE__ */ new Set(), o = (e) => {
		if (!e || i.length >= m_) return;
		let t = h_(e.label, 80), n = h_(e.value, 180), r = n.toLocaleLowerCase();
		t && n && !a.has(r) && (a.add(r), i.push({
			label: t,
			value: n
		}));
	};
	e.suggestedReplies.forEach(o);
	let s = n.find((e) => Number(e.id) === Number(t.courseId)), c = l_(t), l = h_(t.topic, 56) || h_(s?.title, 56) || "this course", u = r.filter((e) => e.status !== "failed"), d = t.materialIds.length ? u.filter((e) => t.materialIds.includes(e.id)) : u;
	if (c.includes("courseId")) n.slice(0, m_).forEach((e) => o({
		label: `Use ${h_(e.code, 24)}`,
		value: `Create this quiz for ${__(e)}.`
	}));
	else if (c.includes("topic")) d.slice(0, 2).forEach((e) => o({
		label: `Use ${g_(e)}`,
		value: `Use the main concepts from “${g_(e)}” as the quiz topic for ${__(s)}.`
	})), o({
		label: `Choose a ${h_(s?.code, 24)} topic`,
		value: `Help me choose a focused topic from ${__(s)}.`
	});
	else if (c.includes("difficulty")) [
		"easy",
		"medium",
		"hard",
		"mixed"
	].forEach((e) => o({
		label: `${e[0].toUpperCase()}${e.slice(1)} ${l}`,
		value: `Make the ${l} quiz ${e}.`
	}));
	else if (c.includes("questionCount")) [
		5,
		10,
		15
	].forEach((e) => o({
		label: `${e} ${l} questions`,
		value: `Use ${e} questions for the ${l} quiz.`
	}));
	else if (c.includes("language")) [
		"English",
		"Turkish",
		"Spanish"
	].forEach((e) => o({
		label: `${l} in ${e}`,
		value: `Write the ${l} quiz in ${e}.`
	}));
	else if (c.includes("questionTypeDistribution")) {
		let e = t.questionCount || 10, n = p_.test(`${l} ${s?.title || ""}`), r = Math.min(2, Math.max(1, Math.floor(e / 4)));
		o({
			label: "Mostly multiple choice",
			value: `Use ${e} mostly multiple-choice questions about ${l}.`
		}), o(n ? {
			label: `MCQ + ${r} coding`,
			value: `Use ${e - r} multiple-choice and ${r} coding questions about ${l}.`
		} : {
			label: `MCQ + ${r} short answer`,
			value: `Use ${e - r} multiple-choice and ${r} short-answer questions about ${l}.`
		}), o({
			label: "Balanced mixed quiz",
			value: `Use a balanced mix of question types for the ${l} quiz.`
		});
	} else {
		let n = function(e) {
			let t = Object.entries(e.questionTypeDistribution).filter(([, e]) => Number(e) > 0);
			return t.length ? {
				label: t.map(([e, t]) => `${t} ${f_[e].short}`).join(" + "),
				value: t.map(([e, t]) => `${t} ${f_[e].full} question${t === 1 ? "" : "s"}`).join(" and ")
			} : null;
		}(t);
		if (n && o({
			label: `Keep ${n.label}`,
			value: `Keep the ${l} quiz at ${n.value}.`
		}), d.slice(0, 2).forEach((e) => o({
			label: `${t.materialScope === "course_material_only" ? "Use only" : "Ground in"} ${g_(e)}`,
			value: `${t.materialScope === "course_material_only" ? "Use only" : "Ground the quiz in"} “${g_(e)}” for the ${l} questions.`
		})), e.draft) {
			let e = f_[function(e) {
				return Object.entries(e.questionTypeDistribution).sort((e, t) => Number(t[1]) - Number(e[1]))[0]?.[0] || "multipleChoice";
			}(t)].short;
			o({
				label: `Make ${e} questions harder`,
				value: `Make the ${e} questions more challenging while keeping the ${l} learning objectives.`
			}), o({
				label: t.includeExplanations ? "Tighten explanations" : "Add answer explanations",
				value: t.includeExplanations ? "Make every answer explanation shorter and more precise." : "Add a concise explanation for every answer."
			});
		} else t.questionTypeDistribution.coding > 0 && o({
			label: "Make coding questions scenario-based",
			value: `Make the coding questions scenario-based and focused on ${l}.`
		}), o({
			label: t.includeExplanations ? "Use concise explanations" : "Include explanations",
			value: t.includeExplanations ? "Keep the answer explanations concise and instructional." : "Include a concise explanation for every answer."
		});
	}
	return i.length < 3 && [...e.messages].reverse().find((e) => e.sender === "assistant")?.quickReplies.forEach(o), i.slice(0, m_);
}
// frontend/ai-assistant/src/components/ChatComposer.tsx
function y_({ disabled: e, startRequired: t, isSending: n, hasDraft: r, onSend: i, onAttach: a, onPasteMaterial: o }) {
	let [s, c] = g.useState(""), [l, u] = g.useState(""), d = g.useRef(null), f = e || t, p = (e) => {
		e?.preventDefault();
		let t = s.trim();
		f || n || (t ? (i(t), c(""), u("")) : r && (u("Describe what you want to change first."), d.current?.focus()));
	};
	return /* @__PURE__ */ b.jsxs("form", {
		className: "aiw-composer",
		onSubmit: p,
		"aria-label": "Message the AI quiz assistant",
		children: [
			/* @__PURE__ */ b.jsx("label", {
				htmlFor: "aiw-chat-message",
				className: "aiw-sr-only",
				children: r ? "Describe a revision to the quiz draft" : "Describe the quiz you want to create"
			}),
			/* @__PURE__ */ b.jsx("textarea", {
				ref: d,
				id: "aiw-chat-message",
				value: s,
				onChange: (e) => {
					c(e.target.value), l && u("");
				},
				onKeyDown: (e) => {
					e.key === "Enter" && !e.shiftKey && (e.preventDefault(), p());
				},
				rows: 3,
				maxLength: 8e3,
				disabled: f || n,
				placeholder: r ? "Ask for a controlled revision, for example “Make question 3 harder”…" : "Describe the course, topic, outcomes, difficulty, question types, and special instructions…",
				"aria-describedby": l ? "aiw-composer-validation" : void 0
			}),
			l ? /* @__PURE__ */ b.jsx("p", {
				id: "aiw-composer-validation",
				className: "aiw-composer__validation",
				role: "status",
				children: l
			}) : null,
			/* @__PURE__ */ b.jsxs("div", {
				className: "aiw-composer__footer",
				children: [/* @__PURE__ */ b.jsxs("div", {
					className: "aiw-composer__tools",
					children: [/* @__PURE__ */ b.jsxs("button", {
						type: "button",
						onClick: a,
						disabled: e,
						"aria-label": "Upload course material",
						children: [/* @__PURE__ */ b.jsx("span", {
							"aria-hidden": "true",
							children: "＋"
						}), " Attach"]
					}), /* @__PURE__ */ b.jsx("button", {
						type: "button",
						onClick: o,
						disabled: e,
						"aria-label": "Paste course material",
						children: "Paste notes"
					})]
				}), /* @__PURE__ */ b.jsxs("div", {
					className: "aiw-composer__send",
					children: [/* @__PURE__ */ b.jsxs("span", { children: [s.length, "/8000"] }), /* @__PURE__ */ b.jsx("button", {
						className: "aiw-button aiw-button--primary",
						type: "submit",
						disabled: !r && !s.trim() || f || n,
						children: n ? "Sending…" : r ? "Request revision" : "Send"
					})]
				})]
			})
		]
	});
}
// frontend/ai-assistant/src/components/GenerationProgress.tsx
var b_ = [
	"validating_quiz_plan",
	"retrieving_course_material",
	"selecting_source_passages",
	"generating_questions",
	"validating_generated_output",
	"saving_draft",
	"opening_review_workspace"
];
function x_({ generation: e, cancelling: t, onCancel: n }) {
	let r = b_.indexOf(e.stage);
	return /* @__PURE__ */ b.jsxs("section", {
		className: "aiw-generation",
		"aria-labelledby": "aiw-generation-title",
		"aria-live": "polite",
		children: [/* @__PURE__ */ b.jsxs("div", {
			className: "aiw-generation__head",
			children: [/* @__PURE__ */ b.jsxs("div", { children: [
				/* @__PURE__ */ b.jsx("span", {
					className: "aiw-eyebrow",
					children: "Generation in progress"
				}),
				/* @__PURE__ */ b.jsx("h3", {
					id: "aiw-generation-title",
					children: s_(e.stage)
				}),
				e.message ? /* @__PURE__ */ b.jsx("p", { children: e.message }) : null
			] }), e.canCancel ? /* @__PURE__ */ b.jsx("button", {
				className: "aiw-button aiw-button--danger aiw-button--small",
				type: "button",
				onClick: n,
				disabled: t,
				children: t ? "Stopping…" : "Stop generation"
			}) : null]
		}), /* @__PURE__ */ b.jsx("ol", {
			className: "aiw-generation__stages",
			"aria-label": "Generation stages",
			children: b_.map((t, n) => /* @__PURE__ */ b.jsxs("li", {
				className: [t === e.stage ? "is-current" : "", r >= 0 && n < r ? "is-complete" : ""].filter(Boolean).join(" "),
				"aria-current": t === e.stage ? "step" : void 0,
				children: [/* @__PURE__ */ b.jsx("span", {
					"aria-hidden": "true",
					children: r >= 0 && n < r ? "✓" : n + 1
				}), s_(t)]
			}, t))
		})]
	});
}
// frontend/ai-assistant/src/components/RevisionPreviewCard.tsx
function S_({ revision: e, applying: t, onApply: n, onDismiss: r }) {
	let i = e.beforeSnapshot.questionCount, a = e.proposedSnapshot.questionCount, o = e.proposedSnapshot.title || e.beforeSnapshot.title || "Untitled quiz", s = i !== null || a !== null;
	return /* @__PURE__ */ b.jsxs("section", {
		className: "aiw-revision-preview",
		"aria-labelledby": "aiw-revision-title",
		children: [
			/* @__PURE__ */ b.jsxs("div", { children: [
				/* @__PURE__ */ b.jsx("span", {
					className: "aiw-eyebrow",
					children: "Revision preview"
				}),
				/* @__PURE__ */ b.jsx("h3", {
					id: "aiw-revision-title",
					children: e.summary
				}),
				/* @__PURE__ */ b.jsx("p", { children: "No quiz content has been replaced yet." })
			] }),
			/* @__PURE__ */ b.jsxs("dl", {
				className: "aiw-revision-facts",
				children: [
					/* @__PURE__ */ b.jsxs("div", { children: [/* @__PURE__ */ b.jsx("dt", { children: "Proposed title" }), /* @__PURE__ */ b.jsx("dd", { children: o })] }),
					s ? /* @__PURE__ */ b.jsxs("div", { children: [/* @__PURE__ */ b.jsx("dt", { children: "Questions" }), /* @__PURE__ */ b.jsxs("dd", {
						"aria-label": `Question count changes from ${i ?? "unknown"} to ${a ?? "unknown"}`,
						children: [
							i ?? "—",
							" ",
							/* @__PURE__ */ b.jsx("span", {
								"aria-hidden": "true",
								children: "→"
							}),
							" ",
							a ?? "—"
						]
					})] }) : null,
					e.changedQuestionCount ? /* @__PURE__ */ b.jsxs("div", { children: [/* @__PURE__ */ b.jsx("dt", { children: "Changed" }), /* @__PURE__ */ b.jsx("dd", { children: e.changedQuestionCount })] }) : null,
					e.removedQuestionCount ? /* @__PURE__ */ b.jsxs("div", { children: [/* @__PURE__ */ b.jsx("dt", { children: "Removed" }), /* @__PURE__ */ b.jsx("dd", { children: e.removedQuestionCount })] }) : null,
					e.addedQuestionCount ? /* @__PURE__ */ b.jsxs("div", { children: [/* @__PURE__ */ b.jsx("dt", { children: "Added" }), /* @__PURE__ */ b.jsx("dd", { children: e.addedQuestionCount })] }) : null
				]
			}),
			e.changes.length ? /* @__PURE__ */ b.jsx("ul", { children: e.changes.map((e, t) => /* @__PURE__ */ b.jsx("li", { children: e }, `${t}-${e}`)) }) : null,
			e.destructive ? /* @__PURE__ */ b.jsx("p", {
				className: "aiw-warning-note",
				children: "This revision replaces or removes existing questions. Review it carefully before applying."
			}) : null,
			/* @__PURE__ */ b.jsxs("div", {
				className: "aiw-inline-actions",
				children: [/* @__PURE__ */ b.jsx("button", {
					className: "aiw-button aiw-button--quiet",
					type: "button",
					onClick: r,
					disabled: t,
					children: "Keep current draft"
				}), /* @__PURE__ */ b.jsx("button", {
					className: "aiw-button aiw-button--primary",
					type: "button",
					onClick: n,
					disabled: t,
					children: t ? "Applying…" : "Apply revision"
				})]
			})
		]
	});
}
// frontend/ai-assistant/src/components/SuggestedReplies.tsx
function C_({ replies: e, onSelect: t, disabled: n = !1 }) {
	return e.length ? /* @__PURE__ */ b.jsx("div", {
		className: "aiw-suggestions",
		"aria-label": "Suggested replies",
		children: e.map((e) => /* @__PURE__ */ b.jsx("button", {
			type: "button",
			onClick: () => t(e.value),
			disabled: n,
			children: e.label
		}, `${e.label}-${e.value}`))
	}) : null;
}
// frontend/ai-assistant/src/components/ChatWorkspace.tsx
var w_ = "What kind of quiz would you like to create? You can describe the course, topic, learning objectives, difficulty, question types and any special instructions.";
function T_({ detail: e, plan: t, courses: n, materials: r, coursesLoading: i, coursesError: a, courseSelectionPending: o, loading: s, error: c, isSending: l, generation: u, cancelling: d, revision: f, applyingRevision: p, onRetryLoad: m, onRetryCourses: h, onOpenCourses: _, onCourseSelect: v, onSend: y, onRetryMessage: x, onAttach: S, onPasteMaterial: C, onCancelGeneration: ee, onApplyRevision: te, onDismissRevision: w, review: T }) {
	let E = g.useRef(null), D = e?.messages || [], ne = g.useMemo(() => v_({
		detail: e,
		plan: t,
		courses: n,
		materials: r
	}), [
		n,
		e,
		r,
		t
	]), re = !!t.courseId && !i && !a && n.length > 0, O = !!e?.draft, ie = !O || e?.draft?.status === "draft", k = !!(u && [
		"queued",
		"generating",
		"cancel_requested"
	].includes(u.status)), A = g.useMemo(() => l_(t), [t]);
	return g.useEffect(() => {
		E.current?.scrollTo({
			top: E.current.scrollHeight,
			behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"
		});
	}, [D.length, l]), /* @__PURE__ */ b.jsxs("section", {
		className: `aiw-chat ${O ? "aiw-chat--with-review" : ""}`,
		"aria-labelledby": "aiw-chat-heading",
		children: [
			/* @__PURE__ */ b.jsxs("header", {
				className: "aiw-chat__header",
				children: [/* @__PURE__ */ b.jsxs("div", { children: [/* @__PURE__ */ b.jsx("span", {
					className: "aiw-eyebrow",
					children: "Guided quiz designer"
				}), /* @__PURE__ */ b.jsx("h2", {
					id: "aiw-chat-heading",
					children: e?.title || "New quiz conversation"
				})] }), e ? /* @__PURE__ */ b.jsx("span", {
					className: "aiw-chat__context",
					children: A.length ? `Still needs ${A.map(d_).slice(0, 2).join(" and ")}` : "Quiz plan is ready"
				}) : null]
			}),
			c ? /* @__PURE__ */ b.jsxs("div", {
				className: "aiw-error-state",
				role: "alert",
				children: [/* @__PURE__ */ b.jsxs("div", { children: [/* @__PURE__ */ b.jsx("strong", { children: "Conversation unavailable" }), /* @__PURE__ */ b.jsx("p", { children: "Your work is still stored. Try loading it again." })] }), /* @__PURE__ */ b.jsx("button", {
					className: "aiw-button aiw-button--quiet",
					type: "button",
					onClick: m,
					children: "Retry"
				})]
			}) : null,
			/* @__PURE__ */ b.jsxs("div", {
				ref: E,
				className: "aiw-message-list",
				"aria-live": "polite",
				"aria-busy": s || l,
				"aria-label": "Conversation messages",
				children: [
					s ? /* @__PURE__ */ b.jsx("p", {
						className: "aiw-loading-message",
						role: "status",
						children: "Loading conversation…"
					}) : null,
					!s && !D.length ? /* @__PURE__ */ b.jsxs("article", {
						className: "aiw-message aiw-message--assistant",
						children: [/* @__PURE__ */ b.jsx("div", {
							className: "aiw-avatar",
							"aria-hidden": "true",
							children: "AI"
						}), /* @__PURE__ */ b.jsxs("div", {
							className: "aiw-message__bubble",
							children: [/* @__PURE__ */ b.jsx("span", {
								className: "aiw-message__author",
								children: "Quiz Assistant"
							}), /* @__PURE__ */ b.jsx("p", { children: w_ })]
						})]
					}) : null,
					!s && !t.courseId ? /* @__PURE__ */ b.jsxs("section", {
						className: "aiw-course-start",
						"aria-labelledby": "aiw-course-start-heading",
						children: [/* @__PURE__ */ b.jsxs("div", { children: [
							/* @__PURE__ */ b.jsx("span", {
								className: "aiw-eyebrow",
								children: "First step"
							}),
							/* @__PURE__ */ b.jsx("h3", {
								id: "aiw-course-start-heading",
								children: "Choose the course for this quiz"
							}),
							/* @__PURE__ */ b.jsx("p", { children: "The course controls available materials, context, and course-specific suggestions." })
						] }), i ? /* @__PURE__ */ b.jsx("p", {
							className: "aiw-muted",
							role: "status",
							children: "Loading courses…"
						}) : a ? /* @__PURE__ */ b.jsxs("div", {
							className: "aiw-inline-error",
							role: "alert",
							children: [/* @__PURE__ */ b.jsx("span", { children: "Courses could not be loaded." }), /* @__PURE__ */ b.jsx("button", {
								type: "button",
								onClick: h,
								children: "Retry"
							})]
						}) : n.length ? /* @__PURE__ */ b.jsxs("label", {
							className: "aiw-field",
							children: [
								/* @__PURE__ */ b.jsx("span", { children: "Course" }),
								/* @__PURE__ */ b.jsxs("select", {
									id: "aiw-start-course",
									"aria-label": "Choose a course to start",
									value: "",
									disabled: o,
									onChange: (e) => {
										let t = Number(e.target.value);
										t && v(t);
									},
									children: [/* @__PURE__ */ b.jsx("option", {
										value: "",
										children: o ? "Starting course workspace…" : "Select a course"
									}), n.map((e) => /* @__PURE__ */ b.jsxs("option", {
										value: e.id,
										children: [
											e.code,
											" — ",
											e.title
										]
									}, e.id))]
								}),
								/* @__PURE__ */ b.jsx("small", { children: "Selecting a course starts and saves this conversation." })
							]
						}) : /* @__PURE__ */ b.jsxs("div", {
							className: "aiw-course-start__empty",
							children: [/* @__PURE__ */ b.jsx("p", { children: "No courses are available for your account yet." }), /* @__PURE__ */ b.jsx("button", {
								className: "aiw-button aiw-button--quiet",
								type: "button",
								onClick: _,
								children: "Open Courses"
							})]
						})]
					}) : null,
					D.map((e) => /* @__PURE__ */ b.jsxs("article", {
						className: `aiw-message aiw-message--${e.sender}`,
						"data-status": e.status,
						children: [/* @__PURE__ */ b.jsx("div", {
							className: "aiw-avatar",
							"aria-hidden": "true",
							children: e.sender === "user" ? "You" : "AI"
						}), /* @__PURE__ */ b.jsxs("div", {
							className: "aiw-message__bubble",
							children: [
								/* @__PURE__ */ b.jsxs("div", {
									className: "aiw-message__meta",
									children: [/* @__PURE__ */ b.jsx("span", {
										className: "aiw-message__author",
										children: e.sender === "user" ? "You" : "Quiz Assistant"
									}), e.createdAt ? /* @__PURE__ */ b.jsx("time", {
										dateTime: c_(e.createdAt),
										children: function(e) {
											if (!e) return "";
											let t = new Date(c_(e));
											return Number.isNaN(t.getTime()) ? "" : new Intl.DateTimeFormat(void 0, {
												hour: "numeric",
												minute: "2-digit"
											}).format(t);
										}(e.createdAt)
									}) : null]
								}),
								/* @__PURE__ */ b.jsx("p", { children: e.content }),
								e.status === "failed" ? /* @__PURE__ */ b.jsx("button", {
									type: "button",
									className: "aiw-text-button",
									onClick: () => x(e),
									children: "Retry message"
								}) : null
							]
						})]
					}, e.id)),
					l ? /* @__PURE__ */ b.jsxs("article", {
						className: "aiw-message aiw-message--assistant aiw-message--pending",
						role: "status",
						children: [/* @__PURE__ */ b.jsx("div", {
							className: "aiw-avatar",
							"aria-hidden": "true",
							children: "AI"
						}), /* @__PURE__ */ b.jsxs("div", {
							className: "aiw-message__bubble",
							children: [/* @__PURE__ */ b.jsx("span", {
								className: "aiw-message__author",
								children: "Quiz Assistant"
							}), /* @__PURE__ */ b.jsxs("span", {
								className: "aiw-typing",
								"aria-label": "Assistant is responding",
								children: [
									/* @__PURE__ */ b.jsx("i", {}),
									/* @__PURE__ */ b.jsx("i", {}),
									/* @__PURE__ */ b.jsx("i", {})
								]
							})]
						})]
					}) : null
				]
			}),
			/* @__PURE__ */ b.jsx(C_, {
				replies: re ? ne : [],
				onSelect: y,
				disabled: l || k || o || !ie
			}),
			f ? /* @__PURE__ */ b.jsx(S_, {
				revision: f,
				applying: p,
				onApply: () => te(f),
				onDismiss: w
			}) : null,
			u?.status === "generating" ? /* @__PURE__ */ b.jsx(x_, {
				generation: u,
				cancelling: d,
				onCancel: ee
			}) : null,
			s ? null : /* @__PURE__ */ b.jsx(y_, {
				disabled: o || k || !ie,
				startRequired: !e && !t.courseId,
				isSending: l,
				hasDraft: O,
				onSend: y,
				onAttach: S,
				onPasteMaterial: C
			}),
			T
		]
	});
}
// frontend/ai-assistant/src/components/ConversationSidebar.tsx
function E_({ conversations: e, selectedId: t, isLoading: n, isError: r, isCreating: i, deletingId: a, onNew: o, onSelect: s, onDelete: c, onRetry: l, materials: u }) {
	let [d, f] = g.useState(""), [p, m] = g.useState("all"), [h, _] = g.useState(null), v = g.useMemo(() => {
		let t = d.trim().toLocaleLowerCase();
		return e.filter((e) => {
			let n = !t || e.title.toLocaleLowerCase().includes(t), r = p === "all" || e.status === p;
			return n && r;
		});
	}, [
		e,
		d,
		p
	]), y = e.filter((e) => e.draftId).slice(0, 4);
	return /* @__PURE__ */ b.jsxs("aside", {
		className: "aiw-sidebar",
		"aria-label": "AI conversations and materials",
		children: [
			/* @__PURE__ */ b.jsxs("div", {
				className: "aiw-sidebar__top",
				children: [
					/* @__PURE__ */ b.jsxs("button", {
						className: "aiw-button aiw-button--primary aiw-button--full",
						type: "button",
						onClick: o,
						disabled: i,
						children: [/* @__PURE__ */ b.jsx("span", {
							"aria-hidden": "true",
							children: "＋"
						}), i ? "Starting…" : "New conversation"]
					}),
					/* @__PURE__ */ b.jsxs("label", {
						className: "aiw-search",
						children: [
							/* @__PURE__ */ b.jsx("span", {
								className: "aiw-sr-only",
								children: "Search conversations"
							}),
							/* @__PURE__ */ b.jsx("span", {
								"aria-hidden": "true",
								children: "⌕"
							}),
							/* @__PURE__ */ b.jsx("input", {
								type: "search",
								value: d,
								onChange: (e) => f(e.target.value),
								placeholder: "Search conversations"
							})
						]
					}),
					/* @__PURE__ */ b.jsxs("label", {
						className: "aiw-field aiw-field--compact",
						children: [/* @__PURE__ */ b.jsx("span", { children: "Status" }), /* @__PURE__ */ b.jsxs("select", {
							value: p,
							onChange: (e) => m(e.target.value),
							children: [
								/* @__PURE__ */ b.jsx("option", {
									value: "all",
									children: "All conversations"
								}),
								/* @__PURE__ */ b.jsx("option", {
									value: "gathering_requirements",
									children: "Gathering requirements"
								}),
								/* @__PURE__ */ b.jsx("option", {
									value: "ready_to_generate",
									children: "Ready to generate"
								}),
								/* @__PURE__ */ b.jsx("option", {
									value: "review_required",
									children: "Review required"
								}),
								/* @__PURE__ */ b.jsx("option", {
									value: "draft_saved",
									children: "Draft saved"
								}),
								/* @__PURE__ */ b.jsx("option", {
									value: "generation_failed",
									children: "Generation failed"
								})
							]
						})]
					})
				]
			}),
			/* @__PURE__ */ b.jsxs("section", {
				className: "aiw-sidebar__section",
				"aria-labelledby": "aiw-conversations-heading",
				children: [/* @__PURE__ */ b.jsxs("div", {
					className: "aiw-section-heading",
					children: [/* @__PURE__ */ b.jsx("h2", {
						id: "aiw-conversations-heading",
						children: "Conversations"
					}), /* @__PURE__ */ b.jsx("span", { children: v.length })]
				}), /* @__PURE__ */ b.jsxs("div", {
					className: "aiw-conversation-list",
					children: [
						n ? /* @__PURE__ */ b.jsx("p", {
							className: "aiw-muted",
							role: "status",
							children: "Loading conversations…"
						}) : null,
						r ? /* @__PURE__ */ b.jsxs("div", {
							className: "aiw-inline-error",
							role: "alert",
							children: [/* @__PURE__ */ b.jsx("span", { children: "Conversations could not be loaded." }), /* @__PURE__ */ b.jsx("button", {
								type: "button",
								onClick: l,
								children: "Retry"
							})]
						}) : null,
						!n && !r && !v.length ? /* @__PURE__ */ b.jsx("div", {
							className: "aiw-mini-empty",
							children: /* @__PURE__ */ b.jsx("p", { children: e.length ? "No conversations match this filter." : "No conversations yet." })
						}) : null,
						v.map((e) => /* @__PURE__ */ b.jsxs("div", {
							className: `aiw-conversation-row ${t === e.id ? "is-active" : ""}`,
							children: [/* @__PURE__ */ b.jsxs("button", {
								className: "aiw-conversation",
								type: "button",
								onClick: () => s(e.id),
								"aria-current": t === e.id ? "page" : void 0,
								children: [/* @__PURE__ */ b.jsx("span", {
									className: "aiw-conversation__title",
									children: e.title
								}), /* @__PURE__ */ b.jsx("span", {
									className: `aiw-status aiw-status--${e.status}`,
									children: o_(e.status)
								})]
							}), /* @__PURE__ */ b.jsx("button", {
								className: "aiw-conversation__delete",
								type: "button",
								"aria-label": `Delete conversation: ${e.title}`,
								title: e.status === "generating" ? "Stop quiz generation before deleting this conversation" : "Delete conversation",
								disabled: a === e.id || e.status === "generating",
								onClick: () => _(e),
								children: /* @__PURE__ */ b.jsx("span", {
									"aria-hidden": "true",
									children: "×"
								})
							})]
						}, e.id))
					]
				})]
			}),
			y.length ? /* @__PURE__ */ b.jsxs("section", {
				className: "aiw-sidebar__section",
				"aria-labelledby": "aiw-drafts-heading",
				children: [/* @__PURE__ */ b.jsx("div", {
					className: "aiw-section-heading",
					children: /* @__PURE__ */ b.jsx("h2", {
						id: "aiw-drafts-heading",
						children: "Recent drafts"
					})
				}), /* @__PURE__ */ b.jsx("div", {
					className: "aiw-compact-list",
					children: y.map((e) => /* @__PURE__ */ b.jsxs("button", {
						type: "button",
						onClick: () => s(e.id),
						children: [/* @__PURE__ */ b.jsx("span", { children: e.title }), /* @__PURE__ */ b.jsx("small", { children: o_(e.status) })]
					}, e.id))
				})]
			}) : null,
			u,
			h ? /* @__PURE__ */ b.jsxs(e_, {
				title: "Delete conversation?",
				description: "This permanently removes the conversation and all of its chat messages.",
				onClose: () => _(null),
				children: [/* @__PURE__ */ b.jsxs("p", {
					className: "aiw-delete-conversation-copy",
					children: [/* @__PURE__ */ b.jsx("strong", { children: h.title }), " cannot be recovered after deletion."]
				}), /* @__PURE__ */ b.jsxs("div", {
					className: "aiw-dialog-actions",
					children: [/* @__PURE__ */ b.jsx("button", {
						className: "aiw-button aiw-button--quiet",
						type: "button",
						onClick: () => _(null),
						children: "Cancel"
					}), /* @__PURE__ */ b.jsx("button", {
						className: "aiw-button aiw-button--danger",
						type: "button",
						disabled: a === h.id,
						onClick: () => {
							c(h.id), _(null);
						},
						children: a === h.id ? "Deleting…" : "Delete conversation"
					})]
				})]
			}) : null
		]
	});
}
// frontend/ai-assistant/src/components/MaterialsPanel.tsx
function e1({ client: e, conversationId: t, plan: n, courseId: r, courses: i, coursesLoading: a, coursesError: o, courseSelectionPending: s, onPlanPatch: c, onCourseSelect: l, onRetryCourses: u, onOpenCourses: d, onToast: f }) {
	let p = S(), [m, h] = g.useState(""), _ = Tt({
		queryKey: [
			"ai",
			"materials",
			r
		],
		queryFn: () => e.listMaterials(r),
		enabled: !!r
	}), v = _.data || [], y = Et({
		mutationFn: ({ selectedCourseId: t, file: n }) => e.uploadMaterial(t, n),
		onSuccess: async () => {
			await Promise.all([p.invalidateQueries({ queryKey: [
				"ai",
				"materials",
				r
			] }), t ? p.invalidateQueries({ queryKey: [
				"ai",
				"conversation",
				t
			] }) : Promise.resolve()]), f("Course material indexed.", "success");
		},
		onError: (e) => f(e instanceof Error ? e.message : "Material upload failed.", "error")
	}), x = Et({
		mutationFn: ({ selectedCourseId: t, materialId: n }) => e.deleteMaterial(t, n),
		onSuccess: async (e, i) => {
			c({ materialIds: n.materialIds.filter((e) => e !== i.materialId) }), await Promise.all([p.invalidateQueries({ queryKey: [
				"ai",
				"materials",
				r
			] }), t ? p.invalidateQueries({ queryKey: [
				"ai",
				"conversation",
				t
			] }) : Promise.resolve()]), f("Material removed.", "success");
		},
		onError: (e) => f(e instanceof Error ? e.message : "Could not remove material.", "error")
	}), C = g.useMemo(() => {
		let e = m.trim().toLocaleLowerCase();
		return v.filter((t) => !e || t.originalName.toLocaleLowerCase().includes(e));
	}, [m, v]), ee = (e) => {
		let t = e.target.files?.[0];
		e.target.value = "", t && r && y.mutate({
			selectedCourseId: r,
			file: t
		});
	}, te = (e) => {
		t ? c({ materialIds: n.materialIds.includes(e.id) ? n.materialIds.filter((t) => t !== e.id) : [...n.materialIds, e.id] }) : f("Start a conversation before selecting source material.", "info");
	};
	return /* @__PURE__ */ b.jsxs("section", {
		className: "aiw-sidebar__section aiw-materials",
		"aria-labelledby": "aiw-materials-heading",
		children: [
			/* @__PURE__ */ b.jsx("div", {
				className: "aiw-section-heading",
				children: /* @__PURE__ */ b.jsxs("div", { children: [/* @__PURE__ */ b.jsx("h2", {
					id: "aiw-materials-heading",
					children: "Course materials"
				}), /* @__PURE__ */ b.jsx("small", { children: r ? `${v.length} indexed` : "Choose a course first" })] })
			}),
			r ? null : /* @__PURE__ */ b.jsx("div", {
				className: "aiw-material-course",
				children: a ? /* @__PURE__ */ b.jsx("p", {
					className: "aiw-muted",
					role: "status",
					children: "Loading courses…"
				}) : o ? /* @__PURE__ */ b.jsxs("div", {
					className: "aiw-inline-error",
					role: "alert",
					children: [/* @__PURE__ */ b.jsx("span", { children: "Courses could not be loaded." }), /* @__PURE__ */ b.jsx("button", {
						type: "button",
						onClick: u,
						children: "Retry"
					})]
				}) : i.length ? /* @__PURE__ */ b.jsxs("label", {
					className: "aiw-field",
					children: [/* @__PURE__ */ b.jsx("span", { children: "Course for materials" }), /* @__PURE__ */ b.jsxs("select", {
						"aria-label": "Course for materials",
						value: "",
						disabled: s,
						onChange: (e) => {
							let t = Number(e.target.value);
							t && l(t);
						},
						children: [/* @__PURE__ */ b.jsx("option", {
							value: "",
							children: s ? "Starting workspace…" : "Select a course"
						}), i.map((e) => /* @__PURE__ */ b.jsxs("option", {
							value: e.id,
							children: [
								e.code,
								" — ",
								e.title
							]
						}, e.id))]
					})]
				}) : /* @__PURE__ */ b.jsx("button", {
					className: "aiw-button aiw-button--quiet aiw-button--small aiw-button--full",
					type: "button",
					onClick: d,
					children: "Open Courses"
				})
			}),
			/* @__PURE__ */ b.jsx("input", {
				id: "aiw-material-upload",
				className: "aiw-sr-only",
				type: "file",
				accept: ".pdf,.txt,.md,.docx",
				onChange: ee,
				disabled: !r || s || y.isPending
			}),
			y.isPending ? /* @__PURE__ */ b.jsx("p", {
				className: "aiw-muted",
				role: "status",
				children: "Indexing material…"
			}) : null,
			v.length > 4 ? /* @__PURE__ */ b.jsxs("label", {
				className: "aiw-search aiw-search--small",
				children: [
					/* @__PURE__ */ b.jsx("span", {
						className: "aiw-sr-only",
						children: "Filter course materials"
					}),
					/* @__PURE__ */ b.jsx("span", {
						"aria-hidden": "true",
						children: "⌕"
					}),
					/* @__PURE__ */ b.jsx("input", {
						value: m,
						onChange: (e) => h(e.target.value),
						placeholder: "Filter materials"
					})
				]
			}) : null,
			_.isLoading ? /* @__PURE__ */ b.jsx("p", {
				className: "aiw-muted",
				role: "status",
				children: "Loading materials…"
			}) : null,
			_.isError ? /* @__PURE__ */ b.jsxs("div", {
				className: "aiw-inline-error",
				role: "alert",
				children: [/* @__PURE__ */ b.jsx("span", { children: "Materials could not be loaded." }), /* @__PURE__ */ b.jsx("button", {
					type: "button",
					onClick: () => _.refetch(),
					children: "Retry"
				})]
			}) : null,
			/* @__PURE__ */ b.jsxs("div", {
				className: "aiw-material-list",
				children: [r && !_.isLoading && !C.length ? /* @__PURE__ */ b.jsx("p", {
					className: "aiw-muted",
					children: "No indexed material for this course."
				}) : null, C.map((e) => {
					var t;
					return /* @__PURE__ */ b.jsxs("div", {
						className: "aiw-material",
						children: [/* @__PURE__ */ b.jsxs("label", { children: [/* @__PURE__ */ b.jsx("input", {
							type: "checkbox",
							checked: n.materialIds.includes(e.id),
							onChange: () => te(e),
							disabled: e.status === "failed"
						}), /* @__PURE__ */ b.jsxs("span", { children: [/* @__PURE__ */ b.jsx("strong", { children: e.originalName }), /* @__PURE__ */ b.jsx("small", { children: e.status === "failed" ? e.errorMessage || "Indexing failed" : `${e.chunkCount} chunks${e.byteSize ? ` · ${(t = e.byteSize) ? t < 1024 ? `${t} B` : t < 1048576 ? `${Math.round(t / 1024)} KB` : `${(t / 1024 / 1024).toFixed(1)} MB` : ""}` : ""}` })] })] }), /* @__PURE__ */ b.jsx("button", {
							className: "aiw-icon-button aiw-icon-button--small",
							type: "button",
							"aria-label": `Remove ${e.originalName}`,
							disabled: x.isPending,
							onClick: () => {
								r && window.confirm(`Remove “${e.originalName}” and its indexed chunks?`) && x.mutate({
									selectedCourseId: r,
									materialId: e.id
								});
							},
							children: "×"
						})]
					}, e.id);
				})]
			})
		]
	});
}
// frontend/ai-assistant/src/components/PasteMaterialDialog.tsx
function t1({ client: e, courseId: t, conversationId: n, onClose: r, onToast: i }) {
	let a = S(), [o, s] = g.useState("Pasted course notes"), [c, l] = g.useState(""), u = Et({
		mutationFn: () => e.pasteMaterial(t, {
			name: o.trim(),
			content: c.trim()
		}),
		onSuccess: async () => {
			await Promise.all([a.invalidateQueries({ queryKey: [
				"ai",
				"materials",
				t
			] }), n ? a.invalidateQueries({ queryKey: [
				"ai",
				"conversation",
				n
			] }) : Promise.resolve()]), i("Pasted notes indexed.", "success"), r();
		},
		onError: (e) => i(e instanceof Error ? e.message : "Could not index pasted notes.", "error")
	});
	return /* @__PURE__ */ b.jsx(e_, {
		title: "Paste course material",
		description: "The text is treated as untrusted reference content and indexed only for this course.",
		onClose: r,
		size: "wide",
		children: /* @__PURE__ */ b.jsxs("form", {
			className: "aiw-dialog-form",
			onSubmit: (e) => {
				e.preventDefault(), o.trim() && c.trim() && u.mutate();
			},
			children: [
				/* @__PURE__ */ b.jsxs("label", {
					className: "aiw-field",
					children: [/* @__PURE__ */ b.jsx("span", { children: "Material name" }), /* @__PURE__ */ b.jsx("input", {
						value: o,
						onChange: (e) => s(e.target.value),
						maxLength: 160,
						required: !0
					})]
				}),
				/* @__PURE__ */ b.jsxs("label", {
					className: "aiw-field",
					children: [/* @__PURE__ */ b.jsx("span", { children: "Course notes" }), /* @__PURE__ */ b.jsx("textarea", {
						value: c,
						onChange: (e) => l(e.target.value),
						rows: 12,
						maxLength: 1e5,
						required: !0,
						placeholder: "Paste lecture notes, reading excerpts, or other course-owned content…"
					})]
				}),
				/* @__PURE__ */ b.jsxs("p", {
					className: "aiw-field-hint",
					children: [c.length.toLocaleString(), " / 100,000 characters"]
				}),
				/* @__PURE__ */ b.jsxs("div", {
					className: "aiw-dialog-actions",
					children: [/* @__PURE__ */ b.jsx("button", {
						className: "aiw-button aiw-button--quiet",
						type: "button",
						onClick: r,
						children: "Cancel"
					}), /* @__PURE__ */ b.jsx("button", {
						className: "aiw-button aiw-button--primary",
						type: "submit",
						disabled: !o.trim() || !c.trim() || u.isPending,
						children: u.isPending ? "Indexing notes…" : "Index pasted text"
					})]
				})
			]
		})
	});
}
// frontend/ai-assistant/src/components/QuizPlanPanel.tsx
var n1 = [
	["multipleChoice", "Multiple choice"],
	["trueFalse", "True / false"],
	["shortAnswer", "Short answer"],
	["essay", "Essay"],
	["coding", "Coding"]
];
function r1(e) {
	return e == null || e === "" ? "Not set" : e;
}
function i1({ plan: e, courses: t, coursesLoading: n, coursesError: r, courseSelectionPending: i, courseLocked: a, conversationId: o, conversationStatus: s, generation: c, generating: l, generationAvailable: u, generationConfigured: d, onCourseSelect: f, onRetryCourses: p, onOpenCourses: m, onPatch: h, onGenerate: _ }) {
	let [v, y] = g.useState(""), x = l_(e), S = !!o && u_(e), C = t.find((t) => t.id === e.courseId), ee = Object.values(e.questionTypeDistribution).reduce((e, t) => e + Number(t || 0), 0);
	g.useEffect(() => {
		y("");
	}, [o]);
	let te = (t, n) => {
		h({ questionTypeDistribution: {
			...e.questionTypeDistribution,
			[t]: Math.max(0, n)
		} });
	};
	return /* @__PURE__ */ b.jsxs("aside", {
		className: "aiw-plan",
		"aria-labelledby": "aiw-plan-heading",
		children: [
			/* @__PURE__ */ b.jsxs("header", {
				className: "aiw-plan__header",
				children: [/* @__PURE__ */ b.jsxs("div", { children: [/* @__PURE__ */ b.jsx("span", {
					className: "aiw-eyebrow",
					children: "Live specification"
				}), /* @__PURE__ */ b.jsx("h2", {
					id: "aiw-plan-heading",
					children: "Quiz Plan"
				})] }), /* @__PURE__ */ b.jsxs("span", {
					className: `aiw-readiness ${S ? "is-ready" : ""}`,
					children: [/* @__PURE__ */ b.jsx("i", { "aria-hidden": "true" }), S ? "Ready" : `${x.length} missing`]
				})]
			}),
			/* @__PURE__ */ b.jsxs("div", {
				className: "aiw-plan__status",
				children: [/* @__PURE__ */ b.jsx("span", { children: "Status" }), /* @__PURE__ */ b.jsx("strong", { children: o_(c?.status || s) })]
			}),
			/* @__PURE__ */ b.jsxs("section", {
				className: "aiw-plan-course",
				"aria-labelledby": "aiw-plan-course-heading",
				children: [
					/* @__PURE__ */ b.jsxs("div", { children: [/* @__PURE__ */ b.jsx("h3", {
						id: "aiw-plan-course-heading",
						children: "Course"
					}), /* @__PURE__ */ b.jsx("small", { children: a ? "Locked after draft generation" : "Required before planning or adding material" })] }),
					n ? /* @__PURE__ */ b.jsx("p", {
						className: "aiw-muted",
						role: "status",
						children: "Loading courses…"
					}) : r ? /* @__PURE__ */ b.jsxs("div", {
						className: "aiw-inline-error",
						role: "alert",
						children: [/* @__PURE__ */ b.jsx("span", { children: "Courses could not be loaded." }), /* @__PURE__ */ b.jsx("button", {
							type: "button",
							onClick: p,
							children: "Retry"
						})]
					}) : t.length ? /* @__PURE__ */ b.jsxs("label", {
						className: "aiw-field",
						children: [/* @__PURE__ */ b.jsx("span", {
							className: "aiw-sr-only",
							children: "Quiz course"
						}), /* @__PURE__ */ b.jsxs("select", {
							"aria-label": "Quiz course",
							value: e.courseId || "",
							disabled: i || l || a,
							onChange: (e) => {
								let t = Number(e.target.value);
								t && f(t);
							},
							children: [/* @__PURE__ */ b.jsx("option", {
								value: "",
								disabled: !0,
								children: i ? "Saving course…" : "Select a course"
							}), t.map((e) => /* @__PURE__ */ b.jsxs("option", {
								value: e.id,
								children: [
									e.code,
									" — ",
									e.title
								]
							}, e.id))]
						})]
					}) : /* @__PURE__ */ b.jsx("button", {
						className: "aiw-button aiw-button--quiet aiw-button--small",
						type: "button",
						onClick: m,
						children: "Open Courses"
					}),
					a ? /* @__PURE__ */ b.jsx("p", { children: "Start a new conversation to use another course." }) : null
				]
			}),
			/* @__PURE__ */ b.jsxs("dl", {
				className: "aiw-plan-summary",
				children: [
					/* @__PURE__ */ b.jsxs("div", { children: [/* @__PURE__ */ b.jsx("dt", { children: "Course" }), /* @__PURE__ */ b.jsx("dd", { children: C ? `${C.code} · ${C.title}` : "Not set" })] }),
					/* @__PURE__ */ b.jsxs("div", { children: [/* @__PURE__ */ b.jsx("dt", { children: "Topic" }), /* @__PURE__ */ b.jsx("dd", { children: r1(e.topic) })] }),
					/* @__PURE__ */ b.jsxs("div", { children: [/* @__PURE__ */ b.jsx("dt", { children: "Difficulty" }), /* @__PURE__ */ b.jsx("dd", { children: r1(e.difficulty) })] }),
					/* @__PURE__ */ b.jsxs("div", { children: [/* @__PURE__ */ b.jsx("dt", { children: "Questions" }), /* @__PURE__ */ b.jsx("dd", { children: r1(e.questionCount) })] }),
					/* @__PURE__ */ b.jsxs("div", { children: [/* @__PURE__ */ b.jsx("dt", { children: "Language" }), /* @__PURE__ */ b.jsx("dd", { children: r1(e.language) })] }),
					/* @__PURE__ */ b.jsxs("div", { children: [/* @__PURE__ */ b.jsx("dt", { children: "Knowledge scope" }), /* @__PURE__ */ b.jsx("dd", { children: e.materialScope.replaceAll("_", " ") })] })
				]
			}),
			e.learningObjectives.length ? /* @__PURE__ */ b.jsxs("section", {
				className: "aiw-plan__objectives",
				"aria-labelledby": "aiw-objectives-heading",
				children: [/* @__PURE__ */ b.jsx("h3", {
					id: "aiw-objectives-heading",
					children: "Learning objectives"
				}), /* @__PURE__ */ b.jsx("ul", { children: e.learningObjectives.map((e) => /* @__PURE__ */ b.jsx("li", { children: e }, e)) })]
			}) : null,
			/* @__PURE__ */ b.jsxs("section", {
				className: "aiw-plan__types",
				"aria-labelledby": "aiw-type-summary-heading",
				children: [/* @__PURE__ */ b.jsxs("div", {
					className: "aiw-section-heading",
					children: [/* @__PURE__ */ b.jsx("h3", {
						id: "aiw-type-summary-heading",
						children: "Question mix"
					}), /* @__PURE__ */ b.jsxs("span", { children: [
						ee,
						"/",
						e.questionCount || 0
					] })]
				}), /* @__PURE__ */ b.jsxs("div", {
					className: "aiw-type-bars",
					children: [n1.filter(([t]) => e.questionTypeDistribution[t] > 0).map(([t, n]) => /* @__PURE__ */ b.jsxs("div", { children: [/* @__PURE__ */ b.jsx("span", { children: n }), /* @__PURE__ */ b.jsx("strong", { children: e.questionTypeDistribution[t] })] }, t)), ee ? null : /* @__PURE__ */ b.jsx("p", {
						className: "aiw-muted",
						children: "No question types selected."
					})]
				})]
			}),
			/* @__PURE__ */ b.jsxs("label", {
				className: "aiw-field aiw-draft-title",
				children: [/* @__PURE__ */ b.jsxs("span", { children: ["Draft title ", /* @__PURE__ */ b.jsx("small", { children: "optional" })] }), /* @__PURE__ */ b.jsx("input", {
					value: v,
					maxLength: 120,
					disabled: !o || l,
					onChange: (e) => y(e.target.value),
					placeholder: "AI will suggest one if left blank"
				})]
			}),
			!o || !e.courseId ? /* @__PURE__ */ b.jsx("div", {
				className: "aiw-plan-note",
				role: "status",
				children: "Choose a course above to start a saved quiz plan."
			}) : d ? u ? x.length ? /* @__PURE__ */ b.jsxs("div", {
				className: "aiw-plan-note",
				role: "status",
				children: [
					/* @__PURE__ */ b.jsx("strong", { children: "Still needed:" }),
					" ",
					x.map(d_).join(", ")
				]
			}) : /* @__PURE__ */ b.jsx("div", {
				className: "aiw-plan-note aiw-plan-note--success",
				role: "status",
				children: "The plan is complete. Generation starts only when you choose Generate Draft."
			}) : /* @__PURE__ */ b.jsx("div", {
				className: "aiw-plan-note",
				role: "status",
				children: "AI generation is currently disabled. Your Quiz Plan remains saved."
			}) : /* @__PURE__ */ b.jsx("div", {
				className: "aiw-plan-note",
				role: "status",
				children: "Configure Azure OpenAI in Azure settings before generating a draft."
			}),
			/* @__PURE__ */ b.jsx("button", {
				className: "aiw-button aiw-button--primary aiw-button--full aiw-generate-button",
				type: "button",
				onClick: () => _(v.trim() || void 0),
				disabled: !S || l || !u,
				children: l ? "Generating draft…" : s === "generation_failed" ? "Retry generation" : "Generate Draft"
			}),
			/* @__PURE__ */ b.jsx("p", {
				className: "aiw-safety-copy",
				children: "Generation always creates a private draft. Nothing is published automatically."
			}),
			/* @__PURE__ */ b.jsxs("details", {
				className: "aiw-advanced",
				children: [/* @__PURE__ */ b.jsxs("summary", { children: [/* @__PURE__ */ b.jsx("span", { children: "Advanced settings" }), /* @__PURE__ */ b.jsx("small", { children: "Direct controls for the same Quiz Plan" })] }), /* @__PURE__ */ b.jsxs("fieldset", {
					disabled: !o || l,
					children: [
						/* @__PURE__ */ b.jsx("legend", {
							className: "aiw-sr-only",
							children: "Advanced Quiz Plan settings"
						}),
						/* @__PURE__ */ b.jsxs("label", {
							className: "aiw-field",
							children: [/* @__PURE__ */ b.jsx("span", { children: "Topic" }), /* @__PURE__ */ b.jsx("input", {
								value: e.topic,
								maxLength: 500,
								onChange: (e) => h({ topic: e.target.value }),
								placeholder: "e.g. Python loops"
							})]
						}),
						/* @__PURE__ */ b.jsxs("label", {
							className: "aiw-field",
							children: [/* @__PURE__ */ b.jsxs("span", { children: ["Learning objectives ", /* @__PURE__ */ b.jsx("small", { children: "one per line" })] }), /* @__PURE__ */ b.jsx("textarea", {
								rows: 3,
								value: e.learningObjectives.join("\n"),
								onChange: (e) => h({ learningObjectives: e.target.value.split("\n").map((e) => e.trim()).filter(Boolean) })
							})]
						}),
						/* @__PURE__ */ b.jsxs("div", {
							className: "aiw-field-row",
							children: [/* @__PURE__ */ b.jsxs("label", {
								className: "aiw-field",
								children: [/* @__PURE__ */ b.jsx("span", { children: "Difficulty" }), /* @__PURE__ */ b.jsxs("select", {
									value: e.difficulty,
									onChange: (e) => h({ difficulty: e.target.value }),
									children: [
										/* @__PURE__ */ b.jsx("option", {
											value: "",
											children: "Select difficulty"
										}),
										/* @__PURE__ */ b.jsx("option", {
											value: "easy",
											children: "Easy"
										}),
										/* @__PURE__ */ b.jsx("option", {
											value: "medium",
											children: "Medium"
										}),
										/* @__PURE__ */ b.jsx("option", {
											value: "hard",
											children: "Hard"
										}),
										/* @__PURE__ */ b.jsx("option", {
											value: "mixed",
											children: "Mixed"
										})
									]
								})]
							}), /* @__PURE__ */ b.jsxs("label", {
								className: "aiw-field",
								children: [/* @__PURE__ */ b.jsx("span", { children: "Question count" }), /* @__PURE__ */ b.jsx("input", {
									type: "number",
									min: 1,
									max: 20,
									value: e.questionCount || "",
									onChange: (e) => h({ questionCount: e.target.value ? Number(e.target.value) : null })
								})]
							})]
						}),
						/* @__PURE__ */ b.jsxs("fieldset", {
							className: "aiw-distribution",
							children: [/* @__PURE__ */ b.jsx("legend", { children: "Question type distribution" }), /* @__PURE__ */ b.jsx("div", {
								className: "aiw-distribution__grid",
								children: n1.map(([t, n]) => /* @__PURE__ */ b.jsxs("label", { children: [/* @__PURE__ */ b.jsx("span", { children: n }), /* @__PURE__ */ b.jsx("input", {
									"aria-label": `${n} count`,
									type: "number",
									min: 0,
									max: 20,
									value: e.questionTypeDistribution[t],
									onChange: (e) => te(t, Number(e.target.value || 0))
								})] }, t))
							})]
						}),
						/* @__PURE__ */ b.jsxs("label", {
							className: "aiw-field",
							children: [/* @__PURE__ */ b.jsx("span", { children: "Language" }), /* @__PURE__ */ b.jsx("input", {
								value: e.language,
								maxLength: 60,
								onChange: (e) => h({ language: e.target.value })
							})]
						}),
						/* @__PURE__ */ b.jsxs("label", {
							className: "aiw-field",
							children: [/* @__PURE__ */ b.jsx("span", { children: "Knowledge scope" }), /* @__PURE__ */ b.jsxs("select", {
								value: e.materialScope,
								onChange: (e) => {
									let t = e.target.value;
									h({
										materialScope: t,
										useIndexedMaterialOnly: t === "course_material_only"
									});
								},
								children: [
									/* @__PURE__ */ b.jsx("option", {
										value: "general_knowledge_allowed",
										children: "General model knowledge allowed"
									}),
									/* @__PURE__ */ b.jsx("option", {
										value: "course_material_preferred",
										children: "Course material preferred"
									}),
									/* @__PURE__ */ b.jsx("option", {
										value: "course_material_only",
										children: "Course material only"
									})
								]
							})]
						}),
						/* @__PURE__ */ b.jsxs("label", {
							className: "aiw-check",
							children: [/* @__PURE__ */ b.jsx("input", {
								type: "checkbox",
								checked: e.includeExplanations,
								onChange: (e) => h({ includeExplanations: e.target.checked })
							}), /* @__PURE__ */ b.jsx("span", { children: "Include answer explanations" })]
						}),
						/* @__PURE__ */ b.jsxs("div", {
							className: "aiw-field-row",
							children: [/* @__PURE__ */ b.jsxs("label", {
								className: "aiw-field",
								children: [/* @__PURE__ */ b.jsxs("span", { children: ["Time limit ", /* @__PURE__ */ b.jsx("small", { children: "minutes" })] }), /* @__PURE__ */ b.jsx("input", {
									type: "number",
									min: 1,
									max: 600,
									value: e.timeLimitMinutes || "",
									onChange: (e) => h({ timeLimitMinutes: e.target.value ? Number(e.target.value) : null })
								})]
							}), /* @__PURE__ */ b.jsxs("label", {
								className: "aiw-field",
								children: [/* @__PURE__ */ b.jsxs("span", { children: ["Tags ", /* @__PURE__ */ b.jsx("small", { children: "comma separated" })] }), /* @__PURE__ */ b.jsx("input", {
									value: e.tags.join(", "),
									onChange: (e) => h({ tags: e.target.value.split(",").map((e) => e.trim()).filter(Boolean) })
								})]
							})]
						}),
						/* @__PURE__ */ b.jsxs("label", {
							className: "aiw-field",
							children: [/* @__PURE__ */ b.jsx("span", { children: "Additional instructions" }), /* @__PURE__ */ b.jsx("textarea", {
								rows: 3,
								maxLength: 4e3,
								value: e.specialInstructions,
								onChange: (e) => h({ specialInstructions: e.target.value })
							})]
						}),
						/* @__PURE__ */ b.jsxs("label", {
							className: "aiw-field",
							children: [/* @__PURE__ */ b.jsx("span", { children: "Scoring preferences" }), /* @__PURE__ */ b.jsx("textarea", {
								rows: 2,
								maxLength: 1e3,
								value: e.scoringPreferences,
								onChange: (e) => h({ scoringPreferences: e.target.value }),
								placeholder: "e.g. 2 points each, partial credit for essays"
							})]
						})
					]
				})]
			})
		]
	});
}
// frontend/ai-assistant/src/components/QuizReviewEditor.tsx
var a1 = [
	["multiple_choice", "Multiple choice"],
	["true_false", "True / false"],
	["short_answer", "Short answer"],
	["essay", "Essay"],
	["coding", "Coding"]
];
function o1({ question: e, index: t, total: n, selected: r, disabled: i, onSelect: a, onChange: o, onMove: s, onDelete: c, onDuplicate: l, onRegenerate: u, onOpenSource: d }) {
	let f = g.useId(), p = e.type === "multiple_choice", m = e.type === "true_false", h = (t, n) => {
		o({
			...e,
			[t]: n
		});
	}, _ = (t) => {
		if (t === "multiple_choice") {
			let n = e.options.length >= 3 ? e.options : [
				"Option A",
				"Option B",
				"Option C"
			];
			o({
				...e,
				type: t,
				options: n,
				correctAnswer: n.includes(e.correctAnswer) ? e.correctAnswer : n[0]
			});
		} else o(t === "true_false" ? {
			...e,
			type: t,
			options: ["true", "false"],
			correctAnswer: ["true", "false"].includes(e.correctAnswer) ? e.correctAnswer : "true"
		} : {
			...e,
			type: t,
			options: []
		});
	};
	return /* @__PURE__ */ b.jsxs("article", {
		className: `aiw-question ${r ? "is-selected" : ""}`,
		"aria-labelledby": `${f}-title`,
		children: [
			/* @__PURE__ */ b.jsxs("header", {
				className: "aiw-question__header",
				children: [
					/* @__PURE__ */ b.jsxs("label", {
						className: "aiw-question__select",
						children: [
							/* @__PURE__ */ b.jsx("input", {
								type: "checkbox",
								checked: r,
								onChange: (e) => a(e.target.checked),
								disabled: i
							}),
							/* @__PURE__ */ b.jsx("span", {
								className: "aiw-question__number",
								"aria-hidden": "true",
								children: t + 1
							}),
							/* @__PURE__ */ b.jsxs("span", {
								className: "aiw-sr-only",
								children: ["Select question ", t + 1]
							})
						]
					}),
					/* @__PURE__ */ b.jsxs("div", { children: [/* @__PURE__ */ b.jsxs("h4", {
						id: `${f}-title`,
						children: ["Question ", t + 1]
					}), /* @__PURE__ */ b.jsx("span", {
						className: `aiw-validation aiw-validation--${e.validationStatus}`,
						children: e.validationStatus.replaceAll("_", " ")
					})] }),
					/* @__PURE__ */ b.jsxs("div", {
						className: "aiw-question__order",
						"aria-label": `Reorder question ${t + 1}`,
						children: [/* @__PURE__ */ b.jsx("button", {
							className: "aiw-icon-button aiw-icon-button--small",
							type: "button",
							onClick: () => s(-1),
							disabled: i || t === 0,
							"aria-label": `Move question ${t + 1} up`,
							children: "↑"
						}), /* @__PURE__ */ b.jsx("button", {
							className: "aiw-icon-button aiw-icon-button--small",
							type: "button",
							onClick: () => s(1),
							disabled: i || t === n - 1,
							"aria-label": `Move question ${t + 1} down`,
							children: "↓"
						})]
					})
				]
			}),
			/* @__PURE__ */ b.jsxs("div", {
				className: "aiw-question__body",
				children: [
					/* @__PURE__ */ b.jsxs("div", {
						className: "aiw-field-row aiw-field-row--three",
						children: [
							/* @__PURE__ */ b.jsxs("label", {
								className: "aiw-field",
								children: [/* @__PURE__ */ b.jsx("span", { children: "Question type" }), /* @__PURE__ */ b.jsx("select", {
									value: e.type,
									onChange: (e) => _(e.target.value),
									disabled: i,
									children: a1.map(([e, t]) => /* @__PURE__ */ b.jsx("option", {
										value: e,
										children: t
									}, e))
								})]
							}),
							/* @__PURE__ */ b.jsxs("label", {
								className: "aiw-field",
								children: [/* @__PURE__ */ b.jsx("span", { children: "Difficulty" }), /* @__PURE__ */ b.jsxs("select", {
									value: e.difficulty,
									onChange: (e) => h("difficulty", e.target.value),
									disabled: i,
									children: [
										/* @__PURE__ */ b.jsx("option", {
											value: "easy",
											children: "Easy"
										}),
										/* @__PURE__ */ b.jsx("option", {
											value: "medium",
											children: "Medium"
										}),
										/* @__PURE__ */ b.jsx("option", {
											value: "hard",
											children: "Hard"
										})
									]
								})]
							}),
							/* @__PURE__ */ b.jsxs("label", {
								className: "aiw-field",
								children: [/* @__PURE__ */ b.jsx("span", { children: "Points" }), /* @__PURE__ */ b.jsx("input", {
									type: "number",
									min: .25,
									max: 100,
									step: .25,
									value: e.points,
									onChange: (e) => h("points", Number(e.target.value || 1)),
									disabled: i
								})]
							})
						]
					}),
					/* @__PURE__ */ b.jsxs("label", {
						className: "aiw-field",
						children: [/* @__PURE__ */ b.jsx("span", { children: "Question prompt" }), /* @__PURE__ */ b.jsx("textarea", {
							rows: 3,
							maxLength: 4e3,
							value: e.text,
							onChange: (e) => h("text", e.target.value),
							disabled: i
						})]
					}),
					p ? /* @__PURE__ */ b.jsxs("label", {
						className: "aiw-field",
						children: [/* @__PURE__ */ b.jsxs("span", { children: ["Answer options ", /* @__PURE__ */ b.jsx("small", { children: "one per line" })] }), /* @__PURE__ */ b.jsx("textarea", {
							rows: 4,
							value: e.options.join("\n"),
							onChange: (t) => {
								let n = t.target.value.split("\n"), r = n.includes(e.correctAnswer) ? e.correctAnswer : n.find(Boolean) || "";
								o({
									...e,
									options: n,
									correctAnswer: r
								});
							},
							disabled: i
						})]
					}) : null,
					/* @__PURE__ */ b.jsxs("label", {
						className: "aiw-field",
						children: [/* @__PURE__ */ b.jsx("span", { children: e.type === "essay" ? "Expected answer or rubric" : "Correct answer" }), p || m ? /* @__PURE__ */ b.jsx("select", {
							value: e.correctAnswer,
							onChange: (e) => h("correctAnswer", e.target.value),
							disabled: i,
							children: (m ? ["true", "false"] : e.options.filter(Boolean)).map((e, t) => /* @__PURE__ */ b.jsx("option", {
								value: e,
								children: e
							}, `${t}-${e}`))
						}) : /* @__PURE__ */ b.jsx("textarea", {
							rows: 2,
							maxLength: 2e3,
							value: e.correctAnswer,
							onChange: (e) => h("correctAnswer", e.target.value),
							disabled: i
						})]
					}),
					/* @__PURE__ */ b.jsxs("label", {
						className: "aiw-field",
						children: [/* @__PURE__ */ b.jsx("span", { children: "Explanation" }), /* @__PURE__ */ b.jsx("textarea", {
							rows: 3,
							maxLength: 4e3,
							value: e.explanation,
							onChange: (e) => h("explanation", e.target.value),
							disabled: i
						})]
					}),
					/* @__PURE__ */ b.jsxs("label", {
						className: "aiw-field",
						children: [/* @__PURE__ */ b.jsx("span", { children: "Learning objective" }), /* @__PURE__ */ b.jsx("input", {
							maxLength: 500,
							value: e.learningObjective,
							onChange: (e) => h("learningObjective", e.target.value),
							disabled: i
						})]
					}),
					e.sourceReferences.length ? /* @__PURE__ */ b.jsxs("div", {
						className: "aiw-question__sources",
						children: [/* @__PURE__ */ b.jsx("span", { children: "Sources" }), /* @__PURE__ */ b.jsx("div", { children: e.sourceReferences.map((e) => /* @__PURE__ */ b.jsx("button", {
							type: "button",
							onClick: () => d(e),
							disabled: i && !e.excerpt && !(e.materialId && e.chunkId),
							children: e.label
						}, e.id || e.label)) })]
					}) : null
				]
			}),
			/* @__PURE__ */ b.jsxs("footer", {
				className: "aiw-question__actions",
				children: [
					/* @__PURE__ */ b.jsx("button", {
						className: "aiw-button aiw-button--quiet aiw-button--small",
						type: "button",
						onClick: u,
						disabled: i,
						children: "Regenerate"
					}),
					/* @__PURE__ */ b.jsx("button", {
						className: "aiw-button aiw-button--quiet aiw-button--small",
						type: "button",
						onClick: l,
						disabled: i,
						children: "Duplicate"
					}),
					/* @__PURE__ */ b.jsx("button", {
						className: "aiw-button aiw-button--danger aiw-button--small",
						type: "button",
						onClick: c,
						disabled: i,
						children: "Delete"
					})
				]
			})
		]
	});
}
function s1({ draft: e, draftSaved: t, saving: n, regenerating: r, onSave: i, onRegenerate: a, onOpenQuiz: o, onOpenSource: s }) {
	let [c, l] = g.useState(() => {
		var t = e;
		return {
			...t,
			questions: t.questions.map((e) => ({
				...e,
				options: [...e.options],
				sourceReferences: e.sourceReferences.map((e) => ({ ...e }))
			}))
		};
	}), [u, d] = g.useState(() => JSON.stringify(e)), [f, p] = g.useState(t), [m, h] = g.useState(/* @__PURE__ */ new Set()), _ = n || r, v = e.status !== "draft", y = _ || v, x = JSON.stringify(e);
	g.useEffect(() => {
		let e = JSON.parse(x);
		l(e), d(x), p(t), h(/* @__PURE__ */ new Set());
	}, [x, t]);
	let S = g.useMemo(() => JSON.stringify(c) !== u, [c, u]), C = (e, t) => {
		l((n) => ({
			...n,
			questions: n.questions.map((n, r) => r === e ? t : n)
		}));
	}, ee = (e, t) => {
		let n = e + t;
		n < 0 || n >= c.questions.length || (l((t) => {
			let r = [...t.questions];
			return [r[e], r[n]] = [r[n], r[e]], {
				...t,
				questions: r
			};
		}), h(/* @__PURE__ */ new Set()));
	}, te = (e) => {
		window.confirm(`Delete question ${e + 1} from this draft?`) && (l((t) => ({
			...t,
			questions: t.questions.filter((t, n) => n !== e)
		})), h(/* @__PURE__ */ new Set()));
	}, w = (e) => {
		l((t) => {
			let n = t.questions[e], r = {
				...n,
				id: void 0,
				text: `${n.text} (copy)`,
				options: [...n.options],
				sourceReferences: n.sourceReferences.map((e) => ({ ...e }))
			}, i = [...t.questions];
			return i.splice(e + 1, 0, r), {
				...t,
				questions: i
			};
		}), h(/* @__PURE__ */ new Set());
	}, T = async (e = !0) => {
		let t = await i(c, e);
		return t && (d(JSON.stringify(c)), p(!0)), t;
	}, E = async (e) => {
		e.length && (!S || await T(!1)) && await a(e);
	};
	return /* @__PURE__ */ b.jsxs("section", {
		className: "aiw-review",
		"aria-labelledby": "aiw-review-heading",
		children: [
			/* @__PURE__ */ b.jsxs("header", {
				className: "aiw-review__header",
				children: [/* @__PURE__ */ b.jsxs("div", { children: [
					/* @__PURE__ */ b.jsx("span", {
						className: "aiw-eyebrow",
						children: v ? "Published quiz" : "Review required"
					}),
					/* @__PURE__ */ b.jsx("h3", {
						id: "aiw-review-heading",
						children: v ? "Quiz review" : "Edit quiz draft"
					}),
					/* @__PURE__ */ b.jsx("p", { children: v ? "This quiz is read-only here. Open it in Quizzes to manage its published version." : "Review every question before saving. The quiz remains private." })
				] }), /* @__PURE__ */ b.jsx("span", {
					className: `aiw-save-state ${S ? "is-unsaved" : ""}`,
					role: "status",
					children: v ? "Published in Quizzes" : S ? "Unsaved changes" : f ? "All changes saved" : "Ready to save as draft"
				})]
			}),
			/* @__PURE__ */ b.jsxs("div", {
				className: "aiw-review__meta",
				children: [/* @__PURE__ */ b.jsxs("label", {
					className: "aiw-field",
					children: [/* @__PURE__ */ b.jsx("span", { children: "Quiz title" }), /* @__PURE__ */ b.jsx("input", {
						value: c.title,
						maxLength: 120,
						onChange: (e) => l((t) => ({
							...t,
							title: e.target.value
						})),
						disabled: y
					})]
				}), /* @__PURE__ */ b.jsxs("label", {
					className: "aiw-field",
					children: [/* @__PURE__ */ b.jsx("span", { children: "Description" }), /* @__PURE__ */ b.jsx("textarea", {
						rows: 3,
						value: c.description,
						maxLength: 2e3,
						onChange: (e) => l((t) => ({
							...t,
							description: e.target.value
						})),
						disabled: y
					})]
				})]
			}),
			/* @__PURE__ */ b.jsxs("div", {
				className: "aiw-review__toolbar",
				children: [
					/* @__PURE__ */ b.jsxs("label", { children: [/* @__PURE__ */ b.jsx("input", {
						type: "checkbox",
						checked: c.questions.length > 0 && m.size === c.questions.length,
						onChange: (e) => h(e.target.checked ? new Set(c.questions.map((e, t) => t)) : /* @__PURE__ */ new Set()),
						disabled: y || !c.questions.length
					}), "Select all"] }),
					/* @__PURE__ */ b.jsxs("span", { children: [
						c.questions.length,
						" questions · ",
						c.questions.reduce((e, t) => e + Number(t.points || 0), 0),
						" points"
					] }),
					/* @__PURE__ */ b.jsx("button", {
						className: "aiw-button aiw-button--quiet aiw-button--small",
						type: "button",
						disabled: !m.size || y,
						onClick: () => E([...m].sort((e, t) => e - t)),
						children: r ? "Regenerating…" : `Regenerate selected (${m.size})`
					})
				]
			}),
			/* @__PURE__ */ b.jsxs("div", {
				className: "aiw-question-list",
				children: [c.questions.map((e, t) => /* @__PURE__ */ b.jsx(o1, {
					question: e,
					index: t,
					total: c.questions.length,
					selected: m.has(t),
					disabled: y,
					onSelect: (e) => h((n) => {
						let r = new Set(n);
						return e ? r.add(t) : r.delete(t), r;
					}),
					onChange: (e) => C(t, e),
					onMove: (e) => ee(t, e),
					onDelete: () => te(t),
					onDuplicate: () => w(t),
					onRegenerate: () => E([t]),
					onOpenSource: s
				}, e.id || `${t}-${e.text.slice(0, 24)}`)), c.questions.length ? null : /* @__PURE__ */ b.jsxs("div", {
					className: "aiw-mini-empty",
					children: [/* @__PURE__ */ b.jsx("strong", { children: "This draft has no questions." }), /* @__PURE__ */ b.jsx("p", { children: "Add a manual question or ask the assistant to revise the quiz." })]
				})]
			}),
			/* @__PURE__ */ b.jsxs("footer", {
				className: "aiw-review__footer",
				children: [/* @__PURE__ */ b.jsxs("div", {
					className: "aiw-review__footer-actions",
					children: [/* @__PURE__ */ b.jsx("button", {
						className: "aiw-button aiw-button--quiet",
						type: "button",
						disabled: y || c.questions.length >= 20,
						onClick: () => l((e) => ({
							...e,
							questions: [...e.questions, {
								type: "multiple_choice",
								text: "",
								options: [
									"Option A",
									"Option B",
									"Option C"
								],
								correctAnswer: "Option A",
								explanation: "",
								difficulty: "medium",
								learningObjective: "",
								points: 1,
								sourceReferences: [],
								validationStatus: "pending_review"
							}]
						})),
						children: "＋ Add manual question"
					}), e.quizId ? /* @__PURE__ */ b.jsx("button", {
						className: "aiw-button aiw-button--quiet",
						type: "button",
						disabled: _,
						onClick: () => o(e.quizId),
						children: "Open in Quizzes"
					}) : null]
				}), /* @__PURE__ */ b.jsx("button", {
					className: "aiw-button aiw-button--primary",
					type: "button",
					onClick: () => T(!0),
					disabled: v || !S && f || _ || !c.title.trim() || !c.questions.length,
					children: n ? "Saving…" : "Save as draft"
				})]
			})
		]
	});
}
// frontend/ai-assistant/src/components/SourceReferenceViewer.tsx
function c1({ client: e, courseId: t, source: n, onClose: r }) {
	let i = !!(n.materialId && n.chunkId), a = Tt({
		queryKey: [
			"ai",
			"source",
			t,
			n.materialId,
			n.chunkId
		],
		queryFn: () => e.getMaterialChunk(t, n.materialId, n.chunkId),
		enabled: i
	});
	return /* @__PURE__ */ b.jsxs(e_, {
		title: n.label || "Course material source",
		description: "Use this excerpt to verify the generated question against the selected course material.",
		onClose: r,
		size: "wide",
		children: [
			a.isLoading ? /* @__PURE__ */ b.jsx("p", {
				role: "status",
				children: "Loading source excerpt…"
			}) : null,
			a.isError ? /* @__PURE__ */ b.jsxs("div", {
				className: "aiw-error-state",
				role: "alert",
				children: [/* @__PURE__ */ b.jsxs("div", { children: [/* @__PURE__ */ b.jsx("strong", { children: "Source unavailable" }), /* @__PURE__ */ b.jsx("p", { children: "The excerpt could not be loaded." })] }), /* @__PURE__ */ b.jsx("button", {
					className: "aiw-button aiw-button--quiet",
					type: "button",
					onClick: () => a.refetch(),
					children: "Retry"
				})]
			}) : null,
			/* @__PURE__ */ b.jsxs("article", {
				className: "aiw-source-excerpt",
				children: [/* @__PURE__ */ b.jsx("h3", { children: a.data?.label || n.label }), /* @__PURE__ */ b.jsx("pre", { children: a.data?.content || n.excerpt || "No excerpt is available for this source reference." })]
			}),
			/* @__PURE__ */ b.jsx("div", {
				className: "aiw-dialog-actions",
				children: /* @__PURE__ */ b.jsx("button", {
					className: "aiw-button aiw-button--primary",
					type: "button",
					onClick: r,
					children: "Done"
				})
			})
		]
	});
}
// frontend/ai-assistant/src/App.tsx
var l1 = 1, u1 = "The running LMS server has not loaded the conversational AI routes. Restart the LMS server, then check again.";
function d1(e) {
	return e instanceof Error && e.status === 404 && /api route not found/i.test(e.message);
}
function f1(e, t) {
	return d1(e) ? u1 : e instanceof Error ? e.message : t;
}
var p1 = class extends g.Component {
	state = { error: null };
	static getDerivedStateFromError(e) {
		return { error: e };
	}
	componentDidCatch(e) {
		let t = typeof e?.name == "string" && e.name ? e.name.slice(0, 80) : "RenderError";
		console.error("AI Assistant frontend failed safely.", { name: t });
	}
	render() {
		return this.state.error ? /* @__PURE__ */ b.jsxs("div", {
			className: "aiw-fatal",
			role: "alert",
			children: [
				/* @__PURE__ */ b.jsx("span", {
					className: "aiw-eyebrow",
					children: "AI Assistant unavailable"
				}),
				/* @__PURE__ */ b.jsx("h1", { children: "The conversational workspace could not start." }),
				/* @__PURE__ */ b.jsx("p", { children: "Your saved conversations and drafts were not changed." }),
				/* @__PURE__ */ b.jsxs("div", {
					className: "aiw-inline-actions",
					children: [/* @__PURE__ */ b.jsx("button", {
						className: "aiw-button aiw-button--quiet",
						type: "button",
						onClick: () => location.reload(),
						children: "Reload page"
					}), this.props.onFallback ? /* @__PURE__ */ b.jsx("button", {
						className: "aiw-button aiw-button--primary",
						type: "button",
						onClick: this.props.onFallback,
						children: "Open legacy assistant"
					}) : null]
				})
			]
		}) : this.props.children;
	}
};
function m1({ checking: e, onCheckAgain: t, onFallback: n }) {
	return /* @__PURE__ */ b.jsxs("main", {
		className: "aiw-compatibility",
		role: "alert",
		children: [
			/* @__PURE__ */ b.jsx("span", {
				className: "aiw-eyebrow",
				children: "Server update required"
			}),
			/* @__PURE__ */ b.jsx("h1", { children: "The AI workspace and the running LMS server are out of sync." }),
			/* @__PURE__ */ b.jsx("p", { children: u1 }),
			/* @__PURE__ */ b.jsx("p", { children: "Your existing LMS, conversations, and drafts have not been changed." }),
			/* @__PURE__ */ b.jsxs("div", {
				className: "aiw-inline-actions",
				children: [/* @__PURE__ */ b.jsx("button", {
					className: "aiw-button aiw-button--primary",
					type: "button",
					disabled: e,
					onClick: t,
					children: e ? "Checking…" : "Check again"
				}), n ? /* @__PURE__ */ b.jsx("button", {
					className: "aiw-button aiw-button--quiet",
					type: "button",
					onClick: n,
					children: "Open existing assistant"
				}) : null]
			})
		]
	});
}
function h1({ client: e, user: t, onToast: n, onNavigate: r, onFallback: i }) {
	let a = S(), [o, s] = g.useState(null), [c, l] = g.useState(!1), [u, d] = g.useState("chat"), [f, p] = g.useState(!1), [m, h] = g.useState(!1), [_, v] = g.useState(null), [y, x] = g.useState(null), [C, ee] = g.useState(null), te = g.useRef(null), w = g.useRef(null), T = g.useCallback((e, t = "info") => {
		n?.(e, t);
	}, [n]), E = Tt({
		queryKey: ["ai", "conversations"],
		queryFn: e.listConversations
	}), D = Tt({
		queryKey: ["ai", "courses"],
		queryFn: e.listCourses,
		retry: 1,
		retryDelay: 100
	}), ne = Tt({
		queryKey: ["ai", "settings"],
		queryFn: e.getSettings
	}), re = Tt({
		queryKey: [
			"ai",
			"conversation",
			o
		],
		queryFn: () => e.getConversation(o),
		enabled: !!o
	});
	g.useEffect(() => {
		o || c || !E.data?.length || s(E.data[0].id);
	}, [
		E.data,
		c,
		o
	]), g.useEffect(() => {
		x(null), ee(null);
	}, [o]);
	let O = re.data || null, ie = O?.plan || vh, k = D.data || [], A = E.data || [], ae = o ? A.find((e) => e.id === o) || null : c ? null : A[0] || null, oe = E.isLoading || D.isLoading || !(!A.length || c || o && !re.isLoading), se = Tt({
		queryKey: [
			"ai",
			"materials",
			ie.courseId
		],
		queryFn: () => e.listMaterials(ie.courseId),
		enabled: !!ie.courseId
	}).data || [], ce = O?.status || "gathering_requirements", j = g.useCallback(async () => {
		let t = w.current;
		if (t) {
			w.current = null, te.current && window.clearTimeout(te.current), te.current = null;
			try {
				let n = await e.updatePlan(t.id, t.patch);
				n.conversation ? a.setQueryData([
					"ai",
					"conversation",
					t.id
				], n.conversation) : await a.invalidateQueries({ queryKey: [
					"ai",
					"conversation",
					t.id
				] }), await a.invalidateQueries({ queryKey: ["ai", "conversations"] });
			} catch (e) {
				await a.invalidateQueries({ queryKey: [
					"ai",
					"conversation",
					t.id
				] }), T(f1(e, "Quiz Plan could not be saved."), "error");
			}
		}
	}, [
		e,
		a,
		T
	]);
	g.useEffect(() => () => {
		te.current && window.clearTimeout(te.current), w.current && j();
	}, [j, o]);
	let M = g.useCallback((e) => {
		if (!o) {
			T("Start a conversation before editing the Quiz Plan.", "info");
			return;
		}
		let t = a.getQueryData([
			"ai",
			"conversation",
			o
		]), n = e.courseId === void 0 && t?.plan.courseId ? {
			...e,
			courseId: t.plan.courseId
		} : e;
		a.setQueryData([
			"ai",
			"conversation",
			o
		], (e) => e && {
			...e,
			plan: function(e, t) {
				return {
					...e,
					...t,
					questionTypeDistribution: t.questionTypeDistribution ? {
						...e.questionTypeDistribution,
						...t.questionTypeDistribution
					} : e.questionTypeDistribution
				};
			}(e.plan, n),
			suggestedReplies: []
		});
		let r = w.current;
		w.current = {
			id: o,
			patch: r?.id === o ? {
				...r.patch,
				...n
			} : n
		}, te.current && window.clearTimeout(te.current), te.current = window.setTimeout(() => void j(), 450);
	}, [
		j,
		a,
		o,
		T
	]), le = Et({
		mutationFn: async ({ courseId: t, conversationId: n }) => n ? {
			mode: "updated",
			conversationId: n,
			result: await e.updatePlan(n, {
				courseId: t,
				materialIds: []
			})
		} : {
			mode: "created",
			conversation: await e.createConversation({ courseId: t })
		},
		onSuccess: async (e) => {
			e.mode === "created" ? (a.setQueryData([
				"ai",
				"conversation",
				e.conversation.id
			], e.conversation), s(e.conversation.id), l(!1), x(null), ee(null)) : e.result.conversation ? a.setQueryData([
				"ai",
				"conversation",
				e.conversationId
			], e.result.conversation) : await a.invalidateQueries({ queryKey: [
				"ai",
				"conversation",
				e.conversationId
			] }), await a.invalidateQueries({ queryKey: ["ai", "conversations"] });
		},
		onError: (e) => T(f1(e, "The course could not be selected."), "error")
	}), ue = Et({
		mutationFn: (t) => e.deleteConversation(t),
		onSuccess: async (e, t) => {
			let n = (a.getQueryData(["ai", "conversations"]) || []).filter((e) => e.id !== t);
			a.setQueryData(["ai", "conversations"], n), a.removeQueries({
				queryKey: [
					"ai",
					"conversation",
					t
				],
				exact: !0
			}), a.removeQueries({
				queryKey: [
					"ai",
					"generation",
					t
				],
				exact: !0
			}), o === t && (s(n[0]?.id || null), l(!n.length), x(null), ee(null)), await a.invalidateQueries({ queryKey: ["ai", "conversations"] }), T("Conversation deleted.", "success");
		},
		onError: (e) => T(f1(e, "The conversation could not be deleted."), "error")
	}), de = Et({
		mutationFn: async (t) => {
			if (!o || !O) throw Error("Choose a course before starting the conversation.");
			let n = O.draft ? await e.reviseDraft(o, t) : await e.sendMessage(o, t);
			return {
				conversationId: o,
				currentDetail: O,
				result: n
			};
		},
		onSuccess: async ({ conversationId: e, currentDetail: t, result: n }) => {
			s(e), d("chat"), n.conversation ? a.setQueryData([
				"ai",
				"conversation",
				e
			], n.conversation) : t && o !== e && a.setQueryData([
				"ai",
				"conversation",
				e
			], t), n.revision && (x(n.revision), ee(null)), await Promise.all([a.invalidateQueries({ queryKey: [
				"ai",
				"conversation",
				e
			] }), a.invalidateQueries({ queryKey: ["ai", "conversations"] })]);
		},
		onError: (e) => T(f1(e, "The message could not be sent."), "error")
	}), fe = Et({
		mutationFn: (t) => e.generateDraft(o, typeof crypto < "u" && typeof crypto.randomUUID == "function" ? crypto.randomUUID() : `ai-${Date.now()}-${Math.random().toString(36).slice(2)}`, t),
		onSuccess: async (e) => {
			e.conversation && o && (a.setQueryData([
				"ai",
				"conversation",
				o
			], e.conversation), a.setQueryData([
				"ai",
				"generation",
				o
			], e.conversation.generation || null)), await Promise.all([a.invalidateQueries({ queryKey: [
				"ai",
				"conversation",
				o
			] }), a.invalidateQueries({ queryKey: ["ai", "conversations"] })]);
		},
		onError: (e) => T(f1(e, "Draft generation failed."), "error")
	}), pe = O?.status === "generating" || O?.generation?.status === "generating", me = Tt({
		queryKey: [
			"ai",
			"generation",
			o
		],
		queryFn: () => e.getGenerationStatus(o),
		enabled: !!(o && (pe || fe.isPending)),
		refetchInterval: (e) => [
			"queued",
			"generating",
			"cancel_requested"
		].includes(e.state.data?.status || "") ? 1400 : !1
	}), he = pe || fe.isPending ? me.data || O?.generation || {
		status: "generating",
		stage: "validating_quiz_plan",
		message: "",
		canCancel: !1,
		startedAt: "",
		updatedAt: ""
	} : O?.generation || null, ge = g.useRef("");
	g.useEffect(() => {
		let e = me.data?.status;
		e && e !== ge.current && (ge.current = e, e !== "generating" && o && (Promise.all([a.invalidateQueries({ queryKey: [
			"ai",
			"conversation",
			o
		] }), a.invalidateQueries({ queryKey: ["ai", "conversations"] })]), e === "completed" && T("Quiz draft is ready for review and available in Quizzes.", "success")));
	}, [
		me.data?.status,
		a,
		o,
		T
	]);
	let _e = Et({
		mutationFn: () => e.cancelGeneration(o),
		onSuccess: async () => {
			await Promise.all([a.invalidateQueries({ queryKey: [
				"ai",
				"conversation",
				o
			] }), a.invalidateQueries({ queryKey: [
				"ai",
				"generation",
				o
			] })]), T("Generation stopped.", "info");
		},
		onError: (e) => T(f1(e, "Generation could not be stopped."), "error")
	}), ve = Et({
		mutationFn: (t) => e.applyRevision(o, t.id),
		onSuccess: async (e) => {
			x(null), ee(null), e.conversation && o && a.setQueryData([
				"ai",
				"conversation",
				o
			], e.conversation), await a.invalidateQueries({ queryKey: [
				"ai",
				"conversation",
				o
			] }), T("Revision applied to the draft.", "success");
		},
		onError: (e) => T(f1(e, "Revision could not be applied."), "error")
	}), ye = Et({
		mutationFn: (t) => e.saveDraft(o, t),
		onSuccess: async (e) => {
			e.conversation && o && a.setQueryData([
				"ai",
				"conversation",
				o
			], e.conversation), await Promise.all([a.invalidateQueries({ queryKey: [
				"ai",
				"conversation",
				o
			] }), a.invalidateQueries({ queryKey: ["ai", "conversations"] })]);
		}
	}), be = async (e, t = !0) => {
		try {
			return await ye.mutateAsync(e), t && T("Draft changes saved.", "success"), !0;
		} catch (e) {
			return T(f1(e, "Draft could not be saved."), "error"), !1;
		}
	}, xe = Et({
		mutationFn: ({ indexes: t, instruction: n }) => e.regenerateQuestions(o, t, n),
		onSuccess: async (e) => {
			e.conversation && o && a.setQueryData([
				"ai",
				"conversation",
				o
			], e.conversation), await a.invalidateQueries({ queryKey: [
				"ai",
				"conversation",
				o
			] }), T("Selected questions regenerated. Review the changes before saving.", "success");
		},
		onError: (e) => T(f1(e, "Questions could not be regenerated."), "error")
	}), Se = y || O?.pendingRevision || null, Ce = Se?.id === C ? null : Se, we = ie.courseId, Te = !!(ne.data && ne.data.conversationApiVersion < l1 || d1(E.error)), Ee = (e) => {
		let t = o;
		j().then(() => {
			le.mutate({
				courseId: e,
				conversationId: t
			});
		});
	}, et = () => {
		j(), s(null), l(!0), x(null), ee(null), d("chat"), window.setTimeout(() => document.getElementById("aiw-start-course")?.focus(), 0);
	}, tt = () => {
		r ? r("#/courses") : location.hash = "#/courses";
	}, nt = () => {
		r ? r("#/quizzes") : location.hash = "#/quizzes";
	}, rt = () => {
		d("chat"), window.setTimeout(() => document.getElementById("aiw-start-course")?.focus(), 0);
	}, it = () => {
		we ? h(!0) : (rt(), T("Choose a course before adding material.", "info"));
	}, at = () => {
		we ? document.getElementById("aiw-material-upload")?.click() : (rt(), T("Choose a course before uploading material.", "info"));
	}, ot = O?.draft ? /* @__PURE__ */ b.jsx(s1, {
		draft: O.draft,
		draftSaved: O.status === "draft_saved",
		saving: ye.isPending,
		regenerating: xe.isPending,
		onSave: be,
		onRegenerate: async (e, t) => {
			await xe.mutateAsync({
				indexes: e,
				instruction: t
			});
		},
		onOpenQuiz: nt,
		onOpenSource: v
	}) : null;
	return Te ? /* @__PURE__ */ b.jsx(m1, {
		checking: ne.isFetching || E.isFetching,
		onCheckAgain: () => {
			Promise.all([ne.refetch(), E.refetch()]);
		},
		onFallback: i
	}) : /* @__PURE__ */ b.jsxs("div", {
		className: "aiw-app",
		children: [
			/* @__PURE__ */ b.jsxs("header", {
				className: "aiw-topbar",
				children: [/* @__PURE__ */ b.jsxs("div", {
					className: "aiw-topbar__title",
					children: [/* @__PURE__ */ b.jsx("div", {
						className: "aiw-product-mark",
						"aria-hidden": "true",
						children: "AI"
					}), /* @__PURE__ */ b.jsxs("div", { children: [
						/* @__PURE__ */ b.jsx("span", {
							className: "aiw-eyebrow",
							children: t.role === "admin" ? "Administrator workspace" : "Teacher workspace"
						}),
						/* @__PURE__ */ b.jsx("h1", { children: "AI Quiz Assistant" }),
						/* @__PURE__ */ b.jsx("p", { children: "Plan together, generate a private draft, then review every question." })
					] })]
				}), /* @__PURE__ */ b.jsxs("div", {
					className: "aiw-topbar__actions",
					children: [/* @__PURE__ */ b.jsxs("span", {
						className: `aiw-config-status ${ne.data?.configured ? "is-ready" : ""}`,
						children: [/* @__PURE__ */ b.jsx("i", { "aria-hidden": "true" }), ne.data?.configured ? "Azure configured" : "Setup required"]
					}), /* @__PURE__ */ b.jsx("button", {
						className: "aiw-button aiw-button--quiet",
						type: "button",
						onClick: () => p(!0),
						children: "Azure settings"
					})]
				})]
			}),
			!ne.data?.enabled && ne.data ? /* @__PURE__ */ b.jsxs("div", {
				className: "aiw-page-alert",
				role: "alert",
				children: [/* @__PURE__ */ b.jsx("strong", { children: "AI generation is disabled." }), /* @__PURE__ */ b.jsx("span", { children: ne.data.message || "Contact an administrator to enable the assistant." })]
			}) : null,
			/* @__PURE__ */ b.jsx("div", {
				className: "aiw-mobile-tabs",
				role: "tablist",
				"aria-label": "AI Assistant workspace panels",
				children: [
					["conversations", "Conversations"],
					["chat", O?.draft ? "Chat & review" : "Chat"],
					["plan", "Quiz Plan"]
				].map(([e, t]) => /* @__PURE__ */ b.jsx("button", {
					id: `aiw-${e}-tab`,
					type: "button",
					role: "tab",
					"aria-selected": u === e,
					"aria-controls": `aiw-${e}-panel`,
					tabIndex: u === e ? 0 : -1,
					onClick: () => d(e),
					children: t
				}, e))
			}),
			/* @__PURE__ */ b.jsxs("div", {
				className: "aiw-layout",
				children: [
					/* @__PURE__ */ b.jsx("div", {
						id: "aiw-conversations-panel",
						className: `aiw-region aiw-region--left ${u === "conversations" ? "is-mobile-active" : ""}`,
						role: "tabpanel",
						"aria-labelledby": "aiw-conversations-tab",
						children: /* @__PURE__ */ b.jsx(E_, {
							conversations: E.data || [],
							selectedId: o,
							isLoading: E.isLoading,
							isError: E.isError,
							isCreating: le.isPending,
							deletingId: ue.isPending ? ue.variables : null,
							onNew: et,
							onRetry: () => {
								E.refetch();
							},
							onSelect: (e) => {
								j(), s(e), l(!1), x(null), ee(null), d("chat");
							},
							onDelete: (e) => {
								w.current?.id === e && (w.current = null, te.current && window.clearTimeout(te.current), te.current = null), ue.mutate(e);
							},
							materials: /* @__PURE__ */ b.jsx(e1, {
								client: e,
								conversationId: o,
								plan: ie,
								courseId: we,
								courses: k,
								coursesLoading: D.isLoading,
								coursesError: D.isError,
								courseSelectionPending: le.isPending,
								onPlanPatch: M,
								onCourseSelect: Ee,
								onRetryCourses: () => {
									D.refetch();
								},
								onOpenCourses: tt,
								onToast: T
							})
						})
					}),
					/* @__PURE__ */ b.jsx("div", {
						id: "aiw-chat-panel",
						className: `aiw-region aiw-region--center ${u === "chat" ? "is-mobile-active" : ""}`,
						role: "tabpanel",
						"aria-labelledby": "aiw-chat-tab",
						children: /* @__PURE__ */ b.jsx(T_, {
							detail: O,
							plan: ie,
							courses: k,
							materials: se,
							coursesLoading: D.isLoading,
							coursesError: D.isError,
							courseSelectionPending: le.isPending,
							loading: oe,
							error: re.isError,
							isSending: de.isPending,
							generation: he,
							cancelling: _e.isPending,
							revision: Ce,
							applyingRevision: ve.isPending,
							onRetryLoad: () => re.refetch(),
							onRetryCourses: () => {
								D.refetch();
							},
							onOpenCourses: tt,
							onCourseSelect: Ee,
							onSend: (e) => {
								!O?.draft && u_(ie) && function(e) {
									let t = e.trim().toLocaleLowerCase().replace(/[.!?]+$/g, "").replace(/\s+/g, " ");
									return t ? /^(?:please )?(?:generate|create|build|produce)(?: (?:it|the quiz|quiz|the draft|draft))?(?: now)?(?: please)?$/.test(t) || /^(?:please )?(?:go ahead and |start )(?:generating|generation|generate)(?: (?:it|the quiz|quiz|the draft|draft))?(?: now)?$/.test(t) || /^(?:lütfen )?(?:oluştur|üret|hazırla)(?: (?:onu|quizi|sınavı|taslağı))?(?: şimdi)?(?: lütfen)?$/.test(t) || /^(?:lütfen )?(?:quizi|sınavı|taslağı) (?:oluştur|üret|hazırla)(?: şimdi)?(?: lütfen)?$/.test(t) : !1;
								}(e) ? fe.mutate(void 0) : de.mutate(e);
							},
							onRetryMessage: (e) => de.mutate(e.content),
							onAttach: at,
							onPasteMaterial: it,
							onCancelGeneration: () => _e.mutate(),
							onApplyRevision: (e) => ve.mutate(e),
							onDismissRevision: () => {
								ee(Ce?.id || null), x(null);
							},
							review: ot
						})
					}),
					/* @__PURE__ */ b.jsx("div", {
						id: "aiw-plan-panel",
						className: `aiw-region aiw-region--right ${u === "plan" ? "is-mobile-active" : ""}`,
						role: "tabpanel",
						"aria-labelledby": "aiw-plan-tab",
						children: /* @__PURE__ */ b.jsx(i1, {
							plan: ie,
							courses: k,
							coursesLoading: D.isLoading,
							coursesError: D.isError,
							courseSelectionPending: le.isPending || oe,
							courseLocked: !!(O?.draft || ae?.draftId),
							conversationId: o,
							conversationStatus: ce,
							generation: he,
							generating: !!(he && [
								"queued",
								"generating",
								"cancel_requested"
							].includes(he.status)),
							generationAvailable: !!(ne.data?.enabled && ne.data?.configured),
							generationConfigured: !!ne.data?.configured,
							onCourseSelect: Ee,
							onRetryCourses: () => {
								D.refetch();
							},
							onOpenCourses: tt,
							onPatch: M,
							onGenerate: (e) => fe.mutate(e)
						})
					})
				]
			}),
			/* @__PURE__ */ b.jsxs("div", {
				className: "aiw-sr-only",
				"aria-live": "polite",
				"aria-atomic": "true",
				children: [de.isPending ? "The assistant is responding." : "", he?.status === "generating" ? `Generation stage: ${he.stage}.` : ""]
			}),
			f ? /* @__PURE__ */ b.jsx(r_, {
				client: e,
				onClose: () => p(!1),
				onToast: T
			}) : null,
			m && we ? /* @__PURE__ */ b.jsx(t1, {
				client: e,
				courseId: we,
				conversationId: o,
				onClose: () => h(!1),
				onToast: T
			}) : null,
			_ && we ? /* @__PURE__ */ b.jsx(c1, {
				client: e,
				courseId: we,
				source: _,
				onClose: () => v(null)
			}) : null
		]
	});
}
function g1({ api: e, user: t, onToast: n, onNavigate: r, onFallback: i }) {
	let [a] = g.useState(() => new vt({ defaultOptions: {
		queries: {
			staleTime: 15e3,
			retry: 1,
			refetchOnWindowFocus: !1
		},
		mutations: { retry: !1 }
	} })), o = g.useMemo(() => (
	// frontend/ai-assistant/src/client.ts
	function(e) {
		return {
			async listConversations() {
				return function(e) {
					let t = og(e, [
						"conversations",
						"items",
						"data"
					]);
					return bm(ag).parse(t).map(yg);
				}(await e.getAiConversations());
			},
			async createConversation(t = {}) {
				return bg(await e.createAiConversation(t));
			},
			async getConversation(t) {
				return bg(await e.getAiConversation(t));
			},
			async deleteConversation(t) {
				return G(await e.deleteAiConversation(t));
			},
			async sendMessage(t, n) {
				return Tg(await e.sendAiConversationMessage(t, n));
			},
			async updatePlan(t, n) {
				let r = { ...n };
				return n.scoringPreferences !== void 0 && (r.gradingPreferences = n.scoringPreferences, delete r.scoringPreferences), Tg(await e.updateAiConversationPlan(t, r));
			},
			async generateDraft(t, n, r) {
				return Tg(await e.generateAiConversationDraft(t, n, r));
			},
			async getGenerationStatus(t) {
				return function(e) {
					return dg(e) || {
						status: "generating",
						stage: "",
						message: "",
						canCancel: !0,
						startedAt: "",
						updatedAt: ""
					};
				}(await e.getAiConversationGenerationStatus(t));
			},
			async cancelGeneration(t) {
				return Tg(await e.cancelAiConversationGeneration(t));
			},
			async reviseDraft(t, n) {
				return Tg(await e.reviseAiConversationDraft(t, n));
			},
			async applyRevision(t, n) {
				return Tg(await e.applyAiConversationRevision(t, n));
			},
			async regenerateQuestions(t, n, r) {
				return Tg(await e.regenerateAiConversationQuestions(t, n, r));
			},
			async saveDraft(t, n) {
				return Tg(await e.saveAiConversationDraft(t, n));
			},
			async listCourses() {
				return function(e) {
					let t = og(e, [
						"courses",
						"items",
						"data"
					]);
					return bm(xg).parse(t).map((e) => ({
						id: e.id,
						code: e.code || `COURSE-${e.id}`,
						title: e.title || e.name || "Untitled course"
					}));
				}(await e.getCourses());
			},
			async getSettings() {
				return wg(await e.getAiSettingsStatus());
			},
			async saveSettings(t) {
				return wg(await e.saveAiSettings(t));
			},
			async testSettings(t) {
				return G(await e.testAiSettings(t));
			},
			async listMaterials(t) {
				return function(e) {
					let t = og(e, [
						"materials",
						"items",
						"data"
					]);
					return bm(Sg).parse(t).map((e) => ({
						id: e.id,
						courseId: e.courseId,
						originalName: e.originalName || e.name || `Material ${e.id}`,
						byteSize: e.byteSize || 0,
						chunkCount: e.chunkCount || 0,
						status: e.status || "ready",
						createdAt: e.createdAt || "",
						errorMessage: e.errorMessage || e.error || ""
					}));
				}(await e.getAiMaterials(t));
			},
			async uploadMaterial(t, n) {
				return G(await e.uploadAiMaterial(t, n));
			},
			async pasteMaterial(t, n) {
				return G(await e.pasteAiMaterial(t, n));
			},
			async deleteMaterial(t, n) {
				return G(await e.deleteAiMaterial(t, n));
			},
			async getMaterialChunk(t, n, r) {
				return function(e) {
					let t = Sm({
						label: U().optional(),
						sourceLabel: U().optional(),
						content: U().optional(),
						excerpt: U().optional(),
						chunkIndex: gh().optional()
					}).passthrough().parse(og(e, ["chunk", "source"]));
					return {
						label: t.label || t.sourceLabel || `Source chunk ${(t.chunkIndex ?? 0) + 1}`,
						content: t.content || t.excerpt || ""
					};
				}(await e.getAiMaterialChunk(t, n, r));
			}
		};
	})(e), [e]);
	return /* @__PURE__ */ b.jsx(p1, {
		onFallback: i,
		children: /* @__PURE__ */ b.jsx(C, {
			client: a,
			children: /* @__PURE__ */ b.jsx(h1, {
				client: o,
				user: t,
				onToast: n,
				onNavigate: r,
				onFallback: i
			})
		})
	});
}
// frontend/ai-assistant/src/index.tsx
function _1(e, t) {
	let n = e.closest("#app");
	n?.classList.add("ai-assistant-page-host"), e.classList.add("ai-assistant-root");
	let r = _h.createRoot(e);
	return r.render(/* @__PURE__ */ b.jsx(g1, {
		api: t.api,
		user: t.user,
		onToast: t.onToast,
		onNavigate: t.onNavigate,
		onFallback: t.onFallback
	})), { unmount() {
		r?.unmount(), r = null, n?.classList.remove("ai-assistant-page-host"), e.classList.remove("ai-assistant-root");
	} };
}
export { g1 as AiAssistantApp, _1 as mountAiAssistant };

//# sourceMappingURL=ai-assistant.js.map