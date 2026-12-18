import {JsonObject, JsonProperty} from 'json2typescript';

@JsonObject('ConnectedUser')
export class ConnectedUser {

    @JsonProperty('id', String)
    private _id: string = undefined;

    @JsonProperty('fullName', String)
    private _fullName: string = undefined;

    @JsonProperty('role', String)
    private _role: string = undefined;


    get id(): string {
        return this._id;
    }

    set id(value: string) {
        this._id = value;
    }

    get fullName(): string {
        return this._fullName;
    }

    set fullName(value: string) {
        this._fullName = value;
    }

    get role(): string {
        return this._role;
    }

    set role(value: string) {
        this._role = value;
    }
}
