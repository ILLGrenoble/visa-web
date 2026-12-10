import {JsonObject, JsonProperty} from 'json2typescript';

@JsonObject('ConnectedUser')
export class ConnectedUser {

    @JsonProperty('id', String)
    private _id: number = undefined;

    @JsonProperty('fullName', String)
    private _fullName: string = undefined;

    @JsonProperty('role', String)
    private _role: string = undefined;


    get id(): number {
        return this._id;
    }

    set id(value: number) {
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
